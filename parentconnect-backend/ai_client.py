"""Unified AI chat — Groq (cloud) and/or Ollama (local), configured via admin settings."""

from __future__ import annotations

import os
from typing import Literal, Optional

import requests
from groq import Groq

import database as db
from key_vault import KeyStore

AiProvider = Literal["auto", "groq", "ollama"]

DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434"
DEFAULT_OLLAMA_MODEL = "llama3.1:8b"
DEFAULT_GROQ_MODEL = "llama-3.1-8b-instant"

_groq_client: Optional[Groq] = None
_groq_key: Optional[str] = None


def invalidate_clients() -> None:
    global _groq_client, _groq_key
    _groq_client = None
    _groq_key = None


def get_ai_settings(key_store: KeyStore) -> dict:
    settings = db.admin_settings_get_all(include_api=False)
    provider = (settings.get("ai_provider") or os.environ.get("AI_PROVIDER", "auto")).lower()
    if provider not in ("groq", "ollama", "auto"):
        provider = "auto"
    ollama_url = (
        settings.get("ollama_base_url")
        or os.environ.get("OLLAMA_BASE_URL", DEFAULT_OLLAMA_URL)
    ).rstrip("/")
    return {
        "provider": provider,
        "groq_key": key_store.get_env("GROQ_API_KEY"),
        "ollama_base_url": ollama_url,
        "ollama_model": settings.get("ollama_model") or os.environ.get("OLLAMA_MODEL", DEFAULT_OLLAMA_MODEL),
        "groq_model": settings.get("groq_model") or os.environ.get("GROQ_MODEL", DEFAULT_GROQ_MODEL),
    }


def ollama_reachable(base_url: str, timeout: float = 3.0) -> bool:
    try:
        resp = requests.get(f"{base_url.rstrip('/')}/api/tags", timeout=timeout)
        return resp.status_code == 200
    except Exception:
        return False


def _get_groq_client(key: str) -> Groq:
    global _groq_client, _groq_key
    if _groq_client is None or _groq_key != key:
        _groq_client = Groq(api_key=key)
        _groq_key = key
    return _groq_client


def _groq_chat(settings: dict, messages: list, temperature: float, max_tokens: int) -> str:
    if not settings["groq_key"]:
        raise RuntimeError("Groq API key is not configured")
    response = _get_groq_client(settings["groq_key"]).chat.completions.create(
        model=settings["groq_model"],
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    content = response.choices[0].message.content
    if not content:
        raise RuntimeError("Groq returned an empty response")
    return content


def _ollama_chat(settings: dict, messages: list, temperature: float, max_tokens: int) -> str:
    url = f"{settings['ollama_base_url']}/api/chat"
    resp = requests.post(
        url,
        json={
            "model": settings["ollama_model"],
            "messages": messages,
            "stream": False,
            "options": {"temperature": temperature, "num_predict": max_tokens},
        },
        timeout=120,
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Ollama HTTP {resp.status_code}: {resp.text[:200]}")
    data = resp.json()
    content = (data.get("message") or {}).get("content")
    if not content:
        raise RuntimeError("Ollama returned an empty response")
    return content


def chat_completion(
    key_store: KeyStore,
    messages: list,
    *,
    temperature: float = 0.2,
    max_tokens: int = 800,
) -> tuple[str, str]:
    """
    Run a chat completion using the configured provider.
    Returns (response_text, provider_used).
    """
    settings = get_ai_settings(key_store)
    mode: AiProvider = settings["provider"]
    errors: list[str] = []

    def try_groq() -> str:
        return _groq_chat(settings, messages, temperature, max_tokens)

    def try_ollama() -> str:
        return _ollama_chat(settings, messages, temperature, max_tokens)

    if mode == "groq":
        return try_groq(), "groq"

    if mode == "ollama":
        return try_ollama(), "ollama"

    # auto: prefer Groq when key is set, fall back to Ollama
    if settings["groq_key"]:
        try:
            return try_groq(), "groq"
        except Exception as exc:
            errors.append(f"Groq: {exc}")

    try:
        return try_ollama(), "ollama"
    except Exception as exc:
        errors.append(f"Ollama: {exc}")

    detail = "; ".join(errors) if errors else "Configure Groq API key and/or Ollama URL in Admin → Settings"
    raise RuntimeError(detail)


def ai_status(key_store: KeyStore) -> dict:
    settings = get_ai_settings(key_store)
    ollama_up = ollama_reachable(settings["ollama_base_url"])
    return {
        "provider_setting": settings["provider"],
        "groq_configured": bool(settings["groq_key"]),
        "groq_model": settings["groq_model"],
        "ollama_base_url": settings["ollama_base_url"],
        "ollama_model": settings["ollama_model"],
        "ollama_reachable": ollama_up,
        "ready": bool(settings["groq_key"]) or ollama_up,
    }
