"""AI-powered discovery of events, playgroups, and activities (Tavily + Groq/Ollama)."""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any, Optional

import requests

from key_vault import KeyStore
from ai_client import chat_completion

# Category → human-readable search focus
CATEGORY_SEARCH_TERMS: dict[str, str] = {
    "all": "family events playgroups children's activities classes",
    "playgroup": "playgroups mums and bubs toddler play sessions",
    "outdoor": "outdoor family events park activities children nature",
    "sports": "children sports swimming lessons kids fitness classes",
    "arts": "children art craft music dance classes workshops",
    "library": "library storytime rhymetime baby bounce children",
    "holiday": "school holiday program family events workshops children",
}

EVENT_JSON_SCHEMA = (
    "title, description, date, day_of_week, start_time, end_time, "
    "location, price, event_type (playgroup|regular|special), source_url"
)


def _parse_events_json(text: str) -> list[dict[str, Any]]:
    match = re.search(r"\[.*\]", text, re.DOTALL)
    if not match:
        return []
    try:
        data = json.loads(match.group())
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def _tavily_search(api_key: str, query: str, max_results: int = 8) -> list[dict[str, Any]]:
    resp = requests.post(
        "https://api.tavily.com/search",
        json={
            "api_key": api_key,
            "query": query,
            "search_depth": "basic",
            "max_results": max_results,
            "include_answer": False,
            "include_raw_content": True,
        },
        timeout=30,
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Tavily search failed ({resp.status_code}): {resp.text[:300]}")
    return resp.json().get("results") or []


def _format_search_results(results: list[dict[str, Any]], max_chars: int = 14000) -> str:
    chunks: list[str] = []
    for i, row in enumerate(results, 1):
        title = row.get("title") or "Untitled"
        url = row.get("url") or ""
        content = (row.get("raw_content") or row.get("content") or "")[:2500]
        chunks.append(f"--- Result {i} ---\nTitle: {title}\nURL: {url}\n{content}\n")
    text = "\n".join(chunks)
    return text[:max_chars]


def build_search_query(
    location: str,
    category: str,
    date_from: Optional[str],
    date_to: Optional[str],
    asd_filter: bool,
    vibe: Optional[str],
) -> str:
    terms = CATEGORY_SEARCH_TERMS.get(category, CATEGORY_SEARCH_TERMS["all"])
    parts = [terms, "near", location, "Queensland Australia"]
    if date_from and date_to:
        parts.extend(["between", date_from, "and", date_to])
    elif date_from:
        parts.extend(["from", date_from])
    if vibe:
        parts.append(vibe)
    if asd_filter:
        parts.append("autism ASD ADHD sensory friendly inclusive")
    return " ".join(parts)


def discover_events(
    key_store: KeyStore,
    *,
    location: str,
    category: str,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    asd_filter: bool = False,
    vibe: Optional[str] = None,
    center_lat: float,
    center_lng: float,
    radius_m: int,
    geocode_fn,
    distance_fn,
) -> tuple[list[dict[str, Any]], str]:
    """
    Search the web for events/playgroups and structure with AI.
    Returns (events, status_message).
    """
    tavily_key = key_store.get_env("TAVILY_API_KEY")
    if not tavily_key:
        return [], "ai_search_unconfigured"

    query = build_search_query(location, category, date_from, date_to, asd_filter, vibe)
    try:
        results = _tavily_search(tavily_key, query)
    except Exception as exc:
        return [], f"search_failed:{exc}"

    if not results:
        return [], "no_web_results"

    search_text = _format_search_results(results)
    date_hint = ""
    if date_from or date_to:
        date_hint = f"Prefer events between {date_from or 'any'} and {date_to or 'any'}. "

    prompt = (
        f"You are finding real events, playgroups, and children's activities near {location}, Australia.\n"
        f"{date_hint}"
        "Use ONLY information from the web search results below. Do not invent events or venues.\n"
        f"Return ONLY a JSON array (no markdown). Each object must have: {EVENT_JSON_SCHEMA}.\n"
        "Include recurring playgroups and one-off events if mentioned. "
        "Use null for missing fields. Return [] if nothing relevant is found.\n\n"
        f"WEB SEARCH RESULTS:\n{search_text}"
    )

    try:
        text, provider = chat_completion(
            key_store,
            [{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=2500,
        )
    except RuntimeError as exc:
        return [], f"ai_failed:{exc}"

    raw_events = _parse_events_json(text)
    structured: list[dict[str, Any]] = []

    for idx, ev in enumerate(raw_events[:15]):
        title = (ev.get("title") or "").strip()
        if not title:
            continue
        loc_text = (ev.get("location") or location).strip()
        lat, lng, dist = None, None, None
        if loc_text:
            try:
                lat, lng = geocode_fn(loc_text)
                dist = distance_fn(center_lat, center_lng, lat, lng)
                if dist > radius_m:
                    continue
            except Exception:
                dist = None

        uid = hashlib.md5(f"{title}|{loc_text}|{ev.get('date')}".encode()).hexdigest()[:12]
        structured.append({
            "id": f"ai_{uid}",
            "name": title,
            "description": ev.get("description"),
            "address": loc_text,
            "date": ev.get("date"),
            "day_of_week": ev.get("day_of_week"),
            "start_time": ev.get("start_time"),
            "end_time": ev.get("end_time"),
            "price": ev.get("price"),
            "event_type": ev.get("event_type") or category,
            "latitude": lat,
            "longitude": lng,
            "distance_meters": dist,
            "source": "ai_search",
            "result_type": "event",
            "category": category,
            "source_url": ev.get("source_url"),
            "ai_provider": provider,
        })

    structured.sort(key=lambda x: x["distance_meters"] if x["distance_meters"] is not None else 999999)
    return structured, "ok"
