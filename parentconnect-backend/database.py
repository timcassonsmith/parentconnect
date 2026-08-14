"""Neon PostgreSQL access layer (replaces Supabase Python client)."""

from __future__ import annotations

import json
import os
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Optional

import psycopg2
from psycopg2.extras import Json, RealDictCursor

DATABASE_URL = os.environ.get("DATABASE_URL", "")


def is_configured() -> bool:
    return bool(DATABASE_URL)


@contextmanager
def get_conn():
    if not DATABASE_URL:
        raise RuntimeError(
            "DATABASE_URL is not set. Add your Neon connection string to parentconnect-backend/.env"
        )
    conn = psycopg2.connect(DATABASE_URL)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fetch_one(query: str, params: tuple = ()) -> Optional[dict[str, Any]]:
    try:
        with get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, params)
                row = cur.fetchone()
                return dict(row) if row else None
    except Exception:
        return None


def fetch_all(query: str, params: tuple = ()) -> list[dict[str, Any]]:
    try:
        with get_conn() as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, params)
                return [dict(row) for row in cur.fetchall()]
    except Exception:
        return []


def execute(query: str, params: tuple = ()) -> None:
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute(query, params)


def execute_returning(query: str, params: tuple = ()) -> Optional[dict[str, Any]]:
    with get_conn() as conn:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(query, params)
            row = cur.fetchone()
            return dict(row) if row else None


# ─── Admin settings ───────────────────────────────────────────────────────────

def admin_settings_get(key: str) -> Optional[str]:
    row = fetch_one("SELECT value FROM admin_settings WHERE key = %s", (key,))
    return row["value"] if row else None


def admin_settings_get_all(include_api: bool = True) -> dict[str, str]:
    rows = fetch_all("SELECT key, value FROM admin_settings")
    out: dict[str, str] = {}
    for row in rows:
        key = row["key"]
        if not include_api and key.startswith("api_"):
            continue
        out[key] = row["value"]
    return out


def admin_settings_get_api_keys() -> list[dict[str, str]]:
    return fetch_all("SELECT key, value FROM admin_settings WHERE key LIKE 'api_%'")


def admin_settings_upsert(key: str, value: str) -> None:
    execute(
        """
        INSERT INTO admin_settings (key, value) VALUES (%s, %s)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
        """,
        (key, value),
    )


# ─── Search cache ─────────────────────────────────────────────────────────────

def cached_search_get(cache_key: str) -> Optional[dict[str, Any]]:
    return fetch_one("SELECT * FROM cached_searches WHERE query = %s", (cache_key,))


def cached_search_upsert(cache_key: str, results: Any, ttl_days: int) -> None:
    execute(
        """
        INSERT INTO cached_searches (query, results, last_updated, ttl_days)
        VALUES (%s, %s, NOW(), %s)
        ON CONFLICT (query) DO UPDATE SET
            results = EXCLUDED.results,
            last_updated = EXCLUDED.last_updated,
            ttl_days = EXCLUDED.ttl_days
        """,
        (cache_key, Json(results), ttl_days),
    )


# ─── Users ────────────────────────────────────────────────────────────────────

def user_get_by_email(email: str) -> Optional[dict[str, Any]]:
    return fetch_one("SELECT * FROM users WHERE email = %s", (email,))


def user_insert(user_id: str, email: str, name: Optional[str], picture: Optional[str]) -> None:
    execute(
        """
        INSERT INTO users (id, email, name, picture)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (email) DO NOTHING
        """,
        (user_id, email, name, picture),
    )


# ─── Donations ────────────────────────────────────────────────────────────────

def donation_insert(user_id: Optional[str], amount: int, stripe_session_id: str) -> None:
    execute(
        """
        INSERT INTO donations (user_id, amount, stripe_session_id, status)
        VALUES (%s, %s, %s, 'pending')
        """,
        (user_id, amount, stripe_session_id),
    )


def donation_mark_completed(stripe_session_id: str) -> None:
    execute(
        "UPDATE donations SET status = 'completed' WHERE stripe_session_id = %s",
        (stripe_session_id,),
    )


def donations_list_all() -> list[dict[str, Any]]:
    return fetch_all("SELECT * FROM donations ORDER BY created_at DESC")


# ─── Events ───────────────────────────────────────────────────────────────────

def events_list_approved(
    location: Optional[str] = None,
    event_type: Optional[str] = None,
) -> list[dict[str, Any]]:
    clauses = ["status = 'approved'"]
    params: list[Any] = []
    if event_type:
        clauses.append("type = %s")
        params.append(event_type)
    if location:
        clauses.append("location ILIKE %s")
        params.append(f"%{location}%")
    where = " AND ".join(clauses)
    return fetch_all(f"SELECT * FROM events WHERE {where} ORDER BY submitted_at DESC", tuple(params))


def events_list_all() -> list[dict[str, Any]]:
    return fetch_all("SELECT * FROM events ORDER BY submitted_at DESC")


def event_insert(record: dict[str, Any]) -> Optional[dict[str, Any]]:
    return execute_returning(
        """
        INSERT INTO events (
            type, title, description, date, day_of_week, start_time, end_time,
            location, price, image_url, latitude, longitude, submitted_by, status
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING *
        """,
        (
            record.get("type"),
            record.get("title"),
            record.get("description"),
            record.get("date"),
            record.get("day_of_week"),
            record.get("start_time"),
            record.get("end_time"),
            record.get("location"),
            record.get("price"),
            record.get("image_url"),
            record.get("latitude"),
            record.get("longitude"),
            record.get("submitted_by"),
            record.get("status", "pending"),
        ),
    )


def event_update_status(event_id: int, status: str) -> None:
    execute("UPDATE events SET status = %s WHERE id = %s", (status, event_id))


# ─── User settings ────────────────────────────────────────────────────────────

def user_settings_get(user_id: str) -> Optional[dict[str, Any]]:
    return fetch_one("SELECT * FROM user_settings WHERE user_id = %s", (user_id,))


def user_settings_upsert(payload: dict[str, Any]) -> None:
    existing = user_settings_get(payload["user_id"]) or {}
    merged = {
        "user_id": payload["user_id"],
        "cache_frequency": payload.get("cache_frequency", existing.get("cache_frequency", "weekly")),
        "default_location": payload.get("default_location", existing.get("default_location", "")),
        "children_ages": payload.get("children_ages", existing.get("children_ages", "")),
        "default_search_radius": payload.get(
            "default_search_radius", existing.get("default_search_radius", 10000)
        ),
    }
    execute(
        """
        INSERT INTO user_settings (
            user_id, cache_frequency, default_location, children_ages, default_search_radius
        ) VALUES (%s, %s, %s, %s, %s)
        ON CONFLICT (user_id) DO UPDATE SET
            cache_frequency = EXCLUDED.cache_frequency,
            default_location = EXCLUDED.default_location,
            children_ages = EXCLUDED.children_ages,
            default_search_radius = EXCLUDED.default_search_radius
        """,
        (
            merged["user_id"],
            merged["cache_frequency"],
            merged["default_location"],
            merged["children_ages"],
            merged["default_search_radius"],
        ),
    )


def parse_cache_age_days(last_updated) -> int:
    """Return age in days for a cached_searches.last_updated value."""
    if last_updated is None:
        return 9999
    if isinstance(last_updated, datetime):
        dt = last_updated
    else:
        text = str(last_updated).replace("Z", "+00:00")
        try:
            dt = datetime.fromisoformat(text.replace("+00:00", ""))
        except Exception:
            return 9999
    return (datetime.utcnow() - dt.replace(tzinfo=None)).days
