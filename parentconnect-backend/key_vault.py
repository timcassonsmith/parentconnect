"""Encrypted API key storage and runtime key resolution."""

import os
import base64
import hashlib
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken

import database as db

ENC_PREFIX = "enc:"

DB_KEY_MAP = {
    "api_groq_key": "GROQ_API_KEY",
    "api_tavily_key": "TAVILY_API_KEY",
    "api_google_places_key": "GOOGLE_PLACES_API_KEY",
    "api_stripe_secret_key": "STRIPE_SECRET_KEY",
    "api_stripe_webhook_secret": "STRIPE_WEBHOOK_SECRET",
}


def _fernet() -> Fernet:
    secret = os.environ.get("ENCRYPTION_KEY", "")
    if not secret:
        raise RuntimeError(
            "ENCRYPTION_KEY is not set. Generate one with: "
            'python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"'
        )
    try:
        return Fernet(secret.encode())
    except Exception:
        derived = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
        return Fernet(derived)


def encrypt_value(value: str) -> str:
    if not value:
        return ""
    token = _fernet().encrypt(value.encode()).decode()
    return f"{ENC_PREFIX}{token}"


def decrypt_value(stored: str) -> str:
    if not stored:
        return ""
    if stored.startswith(ENC_PREFIX):
        try:
            return _fernet().decrypt(stored[len(ENC_PREFIX):].encode()).decode()
        except InvalidToken:
            return ""
    return stored


def mask_value(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 4:
        return "••••"
    return f"••••••{value[-4:]}"


def is_masked(value: str) -> bool:
    return value.startswith("••••")


class KeyStore:
    """Reads encrypted admin keys from Neon PostgreSQL with .env fallback."""

    def __init__(self):
        self._cache: dict[str, str] = {}

    def _load_db_keys(self) -> dict[str, str]:
        if self._cache:
            return self._cache
        try:
            for row in db.admin_settings_get_api_keys():
                self._cache[row["key"]] = decrypt_value(row["value"])
        except Exception:
            pass
        return self._cache

    def invalidate(self):
        self._cache.clear()

    def get(self, db_key: str, env_var: Optional[str] = None) -> str:
        env_name = env_var or DB_KEY_MAP.get(db_key, "")
        db_keys = self._load_db_keys()
        if db_key in db_keys and db_keys[db_key]:
            return db_keys[db_key]
        if env_name:
            return os.environ.get(env_name, "")
        return ""

    def get_env(self, env_var: str) -> str:
        for db_key, mapped in DB_KEY_MAP.items():
            if mapped == env_var:
                return self.get(db_key, env_var)
        return os.environ.get(env_var, "")
