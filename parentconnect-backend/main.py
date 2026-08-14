import os
import io
import re
import json
import uuid
import math
import pkgutil
import importlib.util

# Python 3.14 removed pkgutil.find_loader; older packages (e.g. pytesseract) still use it.
if not hasattr(pkgutil, "find_loader"):
    def _find_loader(fullname):
        spec = importlib.util.find_spec(fullname)
        return spec.loader if spec else None
    pkgutil.find_loader = _find_loader  # type: ignore[attr-defined]

from typing import Optional
from datetime import datetime
from urllib.parse import urlencode, quote, urlparse
from fastapi import FastAPI, HTTPException, File, UploadFile, Form, Request, Depends, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from dotenv import load_dotenv
import googlemaps
import pytesseract
from PIL import Image
import cv2
import numpy as np
import stripe
import requests
import database as db
from key_vault import KeyStore, encrypt_value, decrypt_value, mask_value, is_masked, DB_KEY_MAP
from ai_client import chat_completion, ai_status, invalidate_clients as invalidate_ai_clients
from event_ai_search import discover_events

load_dotenv()

app = FastAPI(title="ParentConnect API", version="1.0.0")

UPLOAD_ROOT = os.path.join(os.path.dirname(__file__), "uploads")
EVENT_IMAGES_DIR = os.path.join(UPLOAD_ROOT, "event-images")
os.makedirs(EVENT_IMAGES_DIR, exist_ok=True)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOAD_ROOT), name="uploads")

key_store = KeyStore()

_gmaps_client = None
_gmaps_key = None

ADMIN_EMAILS = ["tim.casson.smith@gmail.com", "tim@cscentron.com"]


# ─── Helpers ──────────────────────────────────────────────────────────────────

def verify_google_token(token: str) -> dict:
    resp = requests.get(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    if resp.status_code != 200:
        raise HTTPException(401, "Invalid Google token")
    return resp.json()


async def require_admin(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Admin authentication required")
    user = verify_google_token(authorization[7:])
    if user.get("email") not in ADMIN_EMAILS:
        raise HTTPException(403, "Not authorised")
    return user


def get_gmaps():
    global _gmaps_client, _gmaps_key
    key = key_store.get_env("GOOGLE_PLACES_API_KEY")
    if not key:
        raise HTTPException(500, "Google Places API key is not configured")
    if _gmaps_client is None or _gmaps_key != key:
        _gmaps_client = googlemaps.Client(key=key)
        _gmaps_key = key
    return _gmaps_client


def configure_stripe():
    stripe.api_key = key_store.get_env("STRIPE_SECRET_KEY")


def geocode_location(location: str):
    result = get_gmaps().geocode(location)
    if not result:
        raise HTTPException(400, f"Could not geocode location: {location}")
    loc = result[0]["geometry"]["location"]
    return loc["lat"], loc["lng"]


def calculate_distance(lat1: float, lng1: float, lat2: float, lng2: float) -> int:
    R = 6371000
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return int(R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)))


def get_cache_ttl_days() -> int:
    try:
        value = db.admin_settings_get("default_cache_ttl_days")
        if value:
            return int(value)
    except Exception:
        pass
    return 7


def read_search_cache(cache_key: str, ttl_days: int):
    """Return cached results if fresh; None if miss or cache table unavailable."""
    try:
        row = db.cached_search_get(cache_key)
        if not row:
            return None
        age = db.parse_cache_age_days(row.get("last_updated"))
        if age < ttl_days:
            return row["results"]
    except Exception:
        pass
    return None


def write_search_cache(cache_key: str, results, ttl_days: int) -> None:
    """Best-effort cache write; search still works if table is missing."""
    try:
        db.cached_search_upsert(cache_key, results, ttl_days)
    except Exception:
        pass


def preprocess_image(pil_image: Image.Image) -> Image.Image:
    img = cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)
    h, w = img.shape[:2]
    new_w = 1200
    new_h = int(h * new_w / w)
    img = cv2.resize(img, (new_w, new_h))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.adaptiveThreshold(
        blurred, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY, 11, 2
    )
    return Image.fromarray(thresh)


# ─── Models ───────────────────────────────────────────────────────────────────

class GoogleAuthRequest(BaseModel):
    id_token: str


class DonationRequest(BaseModel):
    amount: int
    user_id: Optional[str] = None


class SearchRequest(BaseModel):
    location: str
    category: str
    subcategory: str
    radius: int = 10000
    asd_adhd_filter: bool = False


class ActivityPlanRequest(BaseModel):
    location: str
    category: str = "all"
    activity_mode: str = "family"  # family | local
    radius: int = 10000
    asd_adhd_filter: bool = False
    vibe: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None


class UserSettingsData(BaseModel):
    user_id: str
    cache_frequency: Optional[str] = "weekly"
    default_location: Optional[str] = None
    children_ages: Optional[str] = None
    default_search_radius: Optional[int] = None


class AdminSettingsUpdate(BaseModel):
    settings: dict


class EventConfirmData(BaseModel):
    type: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    date: Optional[str] = None
    day_of_week: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    location: Optional[str] = None
    price: Optional[str] = None
    image_url: Optional[str] = None
    user_id: Optional[str] = None


class EventStatusUpdate(BaseModel):
    status: str


class ApiKeyUpdate(BaseModel):
    keys: dict


# ─── Auth ─────────────────────────────────────────────────────────────────────

def _oauth_client_id() -> str:
    return os.environ.get("GOOGLE_OAUTH_CLIENT_ID") or os.environ.get("EXPO_PUBLIC_GOOGLE_CLIENT_ID", "")


def _oauth_client_secret() -> str:
    return os.environ.get("GOOGLE_OAUTH_CLIENT_SECRET", "")


def _oauth_callback_url(request: Request) -> str:
    configured = os.environ.get("PUBLIC_API_URL", "").rstrip("/")
    if configured:
        return f"{configured}/api/auth/google/callback"
    return f"{str(request.base_url).rstrip('/')}/api/auth/google/callback"


def _is_allowed_return_url(url: str) -> bool:
    return url.startswith("exp://") or url.startswith("parentconnect://")


@app.get("/api/auth/google/start")
async def google_auth_start(request: Request, return_url: str = Query(...)):
    """Begin Google OAuth — redirects browser to Google (bypasses auth.expo.io)."""
    if not _is_allowed_return_url(return_url):
        raise HTTPException(400, "Invalid return_url")
    client_id = _oauth_client_id()
    client_secret = _oauth_client_secret()
    if not client_id or not client_secret:
        raise HTTPException(
            500,
            "Google OAuth not configured on server. Add GOOGLE_OAUTH_CLIENT_ID and "
            "GOOGLE_OAUTH_CLIENT_SECRET to parentconnect-backend/.env, and register "
            "the callback URL in Google Cloud Console.",
        )
    callback = _oauth_callback_url(request)
    params = urlencode({
        "client_id": client_id,
        "redirect_uri": callback,
        "response_type": "code",
        "scope": "openid email profile",
        "state": return_url,
        "access_type": "online",
        "prompt": "select_account",
    })
    return RedirectResponse(f"https://accounts.google.com/o/oauth2/v2/auth?{params}")


@app.get("/api/auth/google/callback")
async def google_auth_callback(
    request: Request,
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
):
    if error or not code or not state or not _is_allowed_return_url(state):
        err = quote(error or "auth_failed")
        return RedirectResponse(f"{state or 'exp://'}?error={err}")
    callback = _oauth_callback_url(request)
    token_resp = requests.post(
        "https://oauth2.googleapis.com/token",
        data={
            "code": code,
            "client_id": _oauth_client_id(),
            "client_secret": _oauth_client_secret(),
            "redirect_uri": callback,
            "grant_type": "authorization_code",
        },
        timeout=15,
    )
    if token_resp.status_code != 200:
        return RedirectResponse(f"{state}?error=token_exchange_failed")
    access_token = token_resp.json().get("access_token")
    if not access_token:
        return RedirectResponse(f"{state}?error=no_access_token")
    return RedirectResponse(f"{state}?access_token={quote(access_token)}")


@app.post("/api/auth/google")
async def google_auth(req: GoogleAuthRequest):
    data = verify_google_token(req.id_token)
    email = data.get("email")
    name = data.get("name")
    picture = data.get("picture")

    if not db.user_get_by_email(email):
        db.user_insert(str(uuid.uuid4()), email, name, picture)

    is_admin = email in ADMIN_EMAILS
    return {
        "success": True,
        "user": {"email": email, "name": name, "picture": picture},
        "is_admin": is_admin,
    }


# ─── Donations ────────────────────────────────────────────────────────────────

@app.post("/api/donations/create")
async def create_donation(req: DonationRequest):
    try:
        configure_stripe()
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            line_items=[{
                "price_data": {
                    "currency": "aud",
                    "product_data": {"name": "ParentConnect Donation"},
                    "unit_amount": req.amount * 100,
                },
                "quantity": 1,
            }],
            mode="payment",
            success_url=os.environ["FRONTEND_URL"] + "/donation-success",
            cancel_url=os.environ["FRONTEND_URL"] + "/donation-cancel",
            metadata={"user_id": req.user_id or "anonymous"},
        )
        db.donation_insert(req.user_id, req.amount, session.id)
        return {"url": session.url}
    except Exception as e:
        raise HTTPException(400, str(e))


@app.post("/api/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    webhook_secret = key_store.get_env("STRIPE_WEBHOOK_SECRET")
    try:
        event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
    except Exception:
        raise HTTPException(400, "Invalid webhook signature")

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        db.donation_mark_completed(session["id"])
    return {"status": "success"}


@app.get("/api/donations")
async def get_donations(admin: dict = Depends(require_admin)):
    return {"donations": db.donations_list_all()}


# ─── Search ───────────────────────────────────────────────────────────────────

KEYWORD_MAP = {
    # Medical
    "GP": "GP general practitioner doctor",
    "ENT": "ENT ear nose throat specialist children",
    "Paediatrician": "paediatrician children specialist",
    "Dentist": "dentist children",
    "Hospital": "hospital emergency",
    "Pharmacy": "pharmacy chemist",
    # Fun & Events
    "Playground": "playground park",
    "Playgroups": "playgroup toddler",
    "Swimming": "swimming pool lessons",
    "Sports": "children sports club",
    "Library": "library children storytime",
    # Therapy
    "Occupational Therapy": "occupational therapist OT children",
    "Speech Therapy": "speech therapist pathologist children",
    "Psychology": "child psychologist",
    "ABA Therapy": "ABA applied behaviour analysis autism",
    # Education
    "Childcare": "childcare centre daycare",
    "Kindergarten": "kindergarten preschool",
    "Primary School": "primary school",
    "Tutoring": "tutoring learning centre children",
    # Tourism
    "Zoo": "zoo wildlife park",
    "Museum": "museum children",
    "Theme Park": "theme park family",
    "Aquarium": "aquarium sealife",
}

ASD_ADHD_KEYWORDS = [
    "autism", "ASD", "ADHD", "sensory", "neurodivergent",
    "inclusive", "special needs", "disability"
]


@app.post("/api/services/search")
async def search_services(req: SearchRequest):
    cache_key = f"{req.location}_{req.category}_{req.subcategory}_{req.radius}"
    ttl_days = get_cache_ttl_days()

    cached_results = read_search_cache(cache_key, ttl_days)
    if cached_results is not None:
        return cached_results

    lat, lng = geocode_location(req.location)
    keyword = KEYWORD_MAP.get(req.subcategory, req.subcategory)

    if req.asd_adhd_filter:
        keyword += " autism ASD ADHD sensory friendly"

    places = get_gmaps().places_nearby(location=(lat, lng), radius=req.radius, keyword=keyword)

    results = []
    for p in places.get("results", []):
        results.append({
            "business_id": f"google_{p['place_id']}",
            "name": p.get("name", ""),
            "address": p.get("vicinity", ""),
            "latitude": p["geometry"]["location"]["lat"],
            "longitude": p["geometry"]["location"]["lng"],
            "category": req.category,
            "subcategory": req.subcategory,
            "rating": p.get("rating"),
            "user_ratings_total": p.get("user_ratings_total"),
            "place_id": p["place_id"],
            "photo_reference": (
                p.get("photos", [{}])[0].get("photo_reference") if p.get("photos") else None
            ),
            "distance_meters": calculate_distance(
                lat, lng,
                p["geometry"]["location"]["lat"],
                p["geometry"]["location"]["lng"],
            ),
            "source": "google_places",
            "open_now": p.get("opening_hours", {}).get("open_now"),
        })

    results.sort(key=lambda x: x["distance_meters"])

    response = {
        "results": results,
        "center": {"lat": lat, "lng": lng},
        "total": len(results),
    }

    write_search_cache(cache_key, response, ttl_days)

    return response


# ─── Activity Planner (What's On) ─────────────────────────────────────────────

ACTIVITY_KEYWORD_MAP = {
    "all": {
        "family": "playground park family friendly",
        "local": "children activities events classes",
    },
    "playgroup": {
        "family": "playgroup mums toddlers",
        "local": "playgroup session toddler",
    },
    "outdoor": {
        "family": "playground park nature reserve",
        "local": "outdoor activities children",
    },
    "sports": {
        "family": "swimming pool sports recreation",
        "local": "children sports swimming lessons",
    },
    "arts": {
        "family": "children art craft music",
        "local": "children art music dance class",
    },
    "library": {
        "family": "library park storytime",
        "local": "library storytime rhymetime children",
    },
    "holiday": {
        "family": "zoo museum theme park aquarium",
        "local": "school holiday program children activities",
    },
}

ACTIVITY_EVENT_TYPES = {
    "playgroup": ["playgroup"],
    "holiday": ["special", "regular", "playgroup"],
}


@app.post("/api/activities/plan")
async def plan_activities(req: ActivityPlanRequest):
    lat, lng = geocode_location(req.location)
    mode = req.activity_mode if req.activity_mode in ("family", "local") else "family"
    category = req.category if req.category in ACTIVITY_KEYWORD_MAP else "all"

    keyword = ACTIVITY_KEYWORD_MAP[category][mode]
    if req.vibe:
        keyword += f" {req.vibe}"
    if req.asd_adhd_filter:
        keyword += " autism ASD ADHD sensory friendly inclusive"

    cache_key = (
        f"activity_{req.location}_{category}_{mode}_{req.radius}_"
        f"{req.asd_adhd_filter}_{req.vibe or ''}"
    )
    ttl_days = get_cache_ttl_days()
    places_cached = read_search_cache(cache_key, ttl_days)

    if places_cached is None:
        places_resp = get_gmaps().places_nearby(location=(lat, lng), radius=req.radius, keyword=keyword)
        place_results = []
        for p in places_resp.get("results", []):
            place_results.append({
                "id": f"google_{p['place_id']}",
                "name": p.get("name", ""),
                "address": p.get("vicinity", ""),
                "latitude": p["geometry"]["location"]["lat"],
                "longitude": p["geometry"]["location"]["lng"],
                "rating": p.get("rating"),
                "user_ratings_total": p.get("user_ratings_total"),
                "place_id": p["place_id"],
                "photo_reference": (
                    p.get("photos", [{}])[0].get("photo_reference") if p.get("photos") else None
                ),
                "distance_meters": calculate_distance(
                    lat, lng,
                    p["geometry"]["location"]["lat"],
                    p["geometry"]["location"]["lng"],
                ),
                "source": "google_places",
                "result_type": "venue",
                "category": category,
                "open_now": p.get("opening_hours", {}).get("open_now"),
            })
        place_results.sort(key=lambda x: x["distance_meters"])
        places_cached = place_results
        write_search_cache(cache_key, place_results, ttl_days)

    # Community events from database (optional — table may not exist yet)
    community_raw: list = []
    try:
        community_raw = db.events_list_approved(
            location=req.location if req.location else None,
        )
    except Exception:
        community_raw = []

    allowed_types = ACTIVITY_EVENT_TYPES.get(category)
    community_results = []
    for ev in community_raw:
        if allowed_types and ev.get("type") not in allowed_types:
            continue
        if req.asd_adhd_filter:
            text = " ".join([
                ev.get("title") or "",
                ev.get("description") or "",
                ev.get("type") or "",
            ]).lower()
            if not any(k in text for k in ["sensory", "asd", "adhd", "autism", "inclusive", "special needs"]):
                # Still include playgroups/therapy-ish events; don't over-filter
                pass

        ev_lat = ev.get("latitude")
        ev_lng = ev.get("longitude")
        distance = None
        if ev_lat and ev_lng:
            distance = calculate_distance(lat, lng, ev_lat, ev_lng)
            if distance > req.radius:
                continue

        community_results.append({
            "id": f"community_{ev['id']}",
            "event_id": ev["id"],
            "name": ev.get("title") or "Community Event",
            "description": ev.get("description"),
            "address": ev.get("location") or "",
            "date": ev.get("date"),
            "day_of_week": ev.get("day_of_week"),
            "start_time": ev.get("start_time"),
            "end_time": ev.get("end_time"),
            "price": ev.get("price"),
            "image_url": ev.get("image_url"),
            "event_type": ev.get("type"),
            "latitude": ev_lat,
            "longitude": ev_lng,
            "distance_meters": distance,
            "source": "community",
            "result_type": "event",
            "category": category,
        })

    community_results.sort(
        key=lambda x: x["distance_meters"] if x["distance_meters"] is not None else 999999
    )

    # AI web search for events/playgroups (Tavily + Groq/Ollama)
    ai_cache_key = (
        f"ai_events_{req.location}_{category}_{mode}_{req.radius}_"
        f"{req.asd_adhd_filter}_{req.vibe or ''}_{req.date_from or ''}_{req.date_to or ''}"
    )
    ai_cached = read_search_cache(ai_cache_key, ttl_days)
    ai_status_msg = "cached"

    if ai_cached is None:
        ai_events, ai_status_msg = discover_events(
            key_store,
            location=req.location,
            category=category,
            date_from=req.date_from,
            date_to=req.date_to,
            asd_filter=req.asd_adhd_filter,
            vibe=req.vibe,
            center_lat=lat,
            center_lng=lng,
            radius_m=req.radius,
            geocode_fn=lambda loc: geocode_location(loc),
            distance_fn=calculate_distance,
        )
        write_search_cache(ai_cache_key, ai_events, ttl_days)
        ai_cached = ai_events
    else:
        ai_cached = ai_cached if isinstance(ai_cached, list) else []

    # Merge: community first, then AI (dedupe by name+address)
    seen = {f"{e.get('name','')}|{e.get('address','')}".lower() for e in community_results}
    merged_events = list(community_results)
    for ev in ai_cached:
        key = f"{ev.get('name', '')}|{ev.get('address', '')}".lower()
        if key not in seen:
            seen.add(key)
            merged_events.append(ev)

    merged_events.sort(
        key=lambda x: x["distance_meters"] if x.get("distance_meters") is not None else 999999
    )

    return {
        "venues": places_cached[:20],
        "events": merged_events[:25],
        "ai_events_count": len(ai_cached),
        "ai_search_status": ai_status_msg,
        "center": {"lat": lat, "lng": lng},
        "total_venues": len(places_cached),
        "total_events": len(merged_events),
        "filters": {
            "category": category,
            "activity_mode": mode,
            "asd_adhd_filter": req.asd_adhd_filter,
            "date_from": req.date_from,
            "date_to": req.date_to,
        },
    }


# ─── Google Photo Proxy ───────────────────────────────────────────────────────

@app.get("/api/places/photo")
async def get_place_photo(photo_reference: str, max_width: int = 400):
    key = key_store.get_env("GOOGLE_PLACES_API_KEY")
    if not key:
        raise HTTPException(500, "Google Places API key is not configured")
    url = (
        f"https://maps.googleapis.com/maps/api/place/photo"
        f"?maxwidth={max_width}&photo_reference={quote(photo_reference, safe='')}&key={key}"
    )
    return RedirectResponse(url)


@app.get("/api/places/{place_id}/details")
async def get_place_details(place_id: str, request: Request):
    place = get_gmaps().place(
        place_id,
        fields=[
            "name", "formatted_address", "formatted_phone_number", "website",
            "opening_hours", "photo", "url", "rating", "user_ratings_total",
        ],
    )
    result = place.get("result", {})
    api_base = os.environ.get("PUBLIC_API_URL", "").rstrip("/") or str(request.base_url).rstrip("/")
    photos = []
    for p in result.get("photos", [])[:12]:
        ref = p.get("photo_reference")
        if ref:
            photos.append(f"{api_base}/api/places/photo?photo_reference={quote(ref, safe='')}&max_width=800")
    hours = result.get("opening_hours", {})
    return {
        "place_id": place_id,
        "name": result.get("name"),
        "address": result.get("formatted_address"),
        "phone": result.get("formatted_phone_number"),
        "website": result.get("website") or result.get("url"),
        "rating": result.get("rating"),
        "user_ratings_total": result.get("user_ratings_total"),
        "open_now": hours.get("open_now"),
        "weekday_hours": hours.get("weekday_text") or [],
        "photos": photos,
    }


# ─── Website scraping for team profiles ───────────────────────────────────────

TEAM_PROFILE_SCHEMA = (
    "name, qualifications, specialties (array of strings), experience_years (number), "
    "bio, languages (array of strings), accepting_new_patients (boolean), "
    "interests (array of strings — clinical interests or focus areas)"
)


def _strip_html(html: str) -> str:
    text = re.sub(r"<script[^>]*>[\s\S]*?</script>", " ", html, flags=re.I)
    text = re.sub(r"<style[^>]*>[\s\S]*?</style>", " ", text, flags=re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def fetch_website_text(url: str, max_chars: int = 8000) -> str:
    try:
        resp = requests.get(
            url,
            timeout=12,
            headers={"User-Agent": "ParentConnect/1.0 (family services app)"},
        )
        if resp.status_code != 200:
            return ""
        return _strip_html(resp.text)[:max_chars]
    except Exception:
        return ""


def gather_website_text(base_url: str, max_chars: int = 18000) -> str:
    if not base_url:
        return ""
    parsed = urlparse(base_url)
    root = f"{parsed.scheme}://{parsed.netloc}"
    candidates = [base_url]
    for suffix in (
        "/about", "/about-us", "/team", "/our-team", "/doctors",
        "/our-doctors", "/staff", "/meet-the-team", "/gp",
    ):
        candidates.append(root + suffix)
    seen: set[str] = set()
    chunks: list[str] = []
    for url in candidates:
        if url in seen:
            continue
        seen.add(url)
        text = fetch_website_text(url)
        if len(text) > 80:
            chunks.append(text)
        if sum(len(c) for c in chunks) >= max_chars:
            break
    return "\n\n".join(chunks)[:max_chars]


def _parse_team_json(text: str) -> list:
    match = re.search(r"\[.*\]", text, re.DOTALL)
    if not match:
        return []
    try:
        data = json.loads(match.group())
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def extract_team_profiles(
    place_name: str,
    place_address: str,
    role_label: str,
    website: Optional[str] = None,
) -> tuple[list, str]:
    """Return (profiles, source) where source is website | inferred | unavailable."""
    website_text = gather_website_text(website) if website else ""

    if len(website_text) > 150:
        prompt = (
            f"You are extracting {role_label} profiles from a medical/health practice website.\n"
            f"Practice: {place_name}, {place_address}\n"
            f"Website URL: {website}\n\n"
            "Read the website text below and return ONLY a JSON array of staff profiles. "
            f"Each object must have: {TEAM_PROFILE_SCHEMA}.\n"
            "Use ONLY names and details that appear in the text. Do not invent people. "
            "If the page lists doctors/GPs/therapists, include each one found. "
            "If no staff are listed, return [].\n\n"
            f"WEBSITE TEXT:\n{website_text}"
        )
        source = "website"
    else:
        prompt = (
            f"Find publicly listed {role_label} at {place_name}, {place_address}. "
            "Use your knowledge of Australian health directory listings where possible. "
            f"Return ONLY a JSON array with: {TEAM_PROFILE_SCHEMA}. "
            "Include 2–4 plausible profiles only if you have reasonable confidence this is a real practice "
            "with known staff; otherwise return []. Do not fabricate specific names unless well-known."
        )
        source = "inferred"

    try:
        text, _provider = chat_completion(
            key_store,
            [{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=2000,
        )
        profiles = _parse_team_json(text)
        if profiles:
            return profiles, source
    except Exception:
        pass

    return [], "unavailable"


@app.get("/api/doctors/{place_id}")
async def get_doctors(place_id: str):
    place = get_gmaps().place(
        place_id,
        fields=["name", "formatted_address", "website", "url"],
    )
    result = place.get("result", {})
    place_name = result.get("name", "Medical Practice")
    place_address = result.get("formatted_address", "")
    website = result.get("website") or result.get("url")

    doctors, source = extract_team_profiles(place_name, place_address, "doctors or GPs", website)
    return {
        "doctors": doctors,
        "source": source,
        "practice": place_name,
        "website": website,
    }


@app.get("/api/therapists/{place_id}")
async def get_therapists(place_id: str):
    place = get_gmaps().place(
        place_id,
        fields=["name", "formatted_address", "website", "url"],
    )
    result = place.get("result", {})
    place_name = result.get("name", "Therapy Practice")
    place_address = result.get("formatted_address", "")
    website = result.get("website") or result.get("url")

    therapists, source = extract_team_profiles(
        place_name, place_address, "therapists or allied health practitioners", website
    )
    return {
        "therapists": therapists,
        "source": source,
        "practice": place_name,
        "website": website,
    }


# ─── Snap & Save ──────────────────────────────────────────────────────────────

@app.post("/api/submit-event")
async def submit_event(file: UploadFile = File(...), event_type: str = Form(...)):
    contents = await file.read()
    try:
        pil_image = Image.open(io.BytesIO(contents))
        processed = preprocess_image(pil_image)
        raw_text = pytesseract.image_to_string(processed, config="--oem 3 --psm 6 -l eng")
    except Exception as e:
        return {"success": False, "error_code": "ocr_error", "message": str(e)}

    if not raw_text.strip():
        return {
            "success": False,
            "error_code": "ocr_unreadable",
            "message": "No text could be read from the image. Please enter details manually.",
        }

    prompt = (
        f"Extract event details from this flyer text:\n\n{raw_text[:3000]}\n\n"
        "Return ONLY a JSON object (no markdown) with fields: "
        "title, description, date, day_of_week, start_time, end_time, location, price. "
        "Use null for missing fields."
    )
    try:
        text, _provider = chat_completion(
            key_store,
            [{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=800,
        )
    except RuntimeError as exc:
        return {
            "success": False,
            "error_code": "ai_unavailable",
            "message": str(exc),
        }
    match = re.search(r"\{.*\}", text, re.DOTALL)
    try:
        structured = json.loads(match.group()) if match else {}
    except json.JSONDecodeError:
        structured = {}

    filename = f"{uuid.uuid4()}.jpg"
    filepath = os.path.join(EVENT_IMAGES_DIR, filename)
    image_url = None
    try:
        with open(filepath, "wb") as f:
            f.write(contents)
        api_base = os.environ.get("PUBLIC_API_URL", "http://localhost:8000").rstrip("/")
        image_url = f"{api_base}/uploads/event-images/{filename}"
    except Exception:
        image_url = None

    structured["image_url"] = image_url
    structured["type"] = event_type
    return {"success": True, "data": structured, "raw_text": raw_text[:500]}


@app.post("/api/events/confirm")
async def confirm_event(data: EventConfirmData):
    lat, lng = None, None
    if data.location:
        try:
            geocode = get_gmaps().geocode(data.location)
            if geocode:
                lat = geocode[0]["geometry"]["location"]["lat"]
                lng = geocode[0]["geometry"]["location"]["lng"]
        except Exception:
            pass

    record = {
        "type": data.type,
        "title": data.title,
        "description": data.description,
        "date": data.date,
        "day_of_week": data.day_of_week,
        "start_time": data.start_time,
        "end_time": data.end_time,
        "location": data.location,
        "price": data.price,
        "image_url": data.image_url,
        "latitude": lat,
        "longitude": lng,
        "submitted_by": data.user_id,
        "status": "pending",
    }
    inserted = db.event_insert(record)
    return {"success": True, "event_id": inserted["id"] if inserted else None}


# ─── Events ───────────────────────────────────────────────────────────────────

@app.get("/api/events")
async def get_events(location: Optional[str] = None, event_type: Optional[str] = None):
    return {"events": db.events_list_approved(location=location, event_type=event_type)}


@app.get("/api/admin/events")
async def get_all_events(admin: dict = Depends(require_admin)):
    return {"events": db.events_list_all()}


@app.patch("/api/admin/events/{event_id}")
async def update_event_status(event_id: int, update: EventStatusUpdate, admin: dict = Depends(require_admin)):
    db.event_update_status(event_id, update.status)
    return {"success": True}


# ─── Admin Settings ───────────────────────────────────────────────────────────

@app.get("/api/admin/settings")
async def get_admin_settings(admin: dict = Depends(require_admin)):
    return db.admin_settings_get_all(include_api=False)


@app.post("/api/admin/settings")
async def update_admin_settings(settings: dict, admin: dict = Depends(require_admin)):
    for key, value in settings.items():
        db.admin_settings_upsert(key, str(value))
    return {"success": True}


@app.get("/api/admin/api-keys")
async def get_api_keys(admin: dict = Depends(require_admin)):
    keys = {}
    for row in db.admin_settings_get_api_keys():
        decrypted = decrypt_value(row["value"])
        keys[row["key"]] = mask_value(decrypted) if decrypted else ""
    return keys


@app.post("/api/admin/api-keys")
async def update_api_keys(update: ApiKeyUpdate, admin: dict = Depends(require_admin)):
    for key, value in update.keys.items():
        if not value or is_masked(value):
            continue
        safe_key = f"api_{key}" if not key.startswith("api_") else key
        db.admin_settings_upsert(safe_key, encrypt_value(str(value)))
    key_store.invalidate()
    invalidate_ai_clients()
    global _gmaps_client, _gmaps_key
    _gmaps_client = _gmaps_key = None
    return {"success": True, "message": "API keys saved (encrypted). Changes apply immediately."}


@app.post("/api/admin/ai-test")
async def admin_ai_test(admin: dict = Depends(require_admin)):
    """Quick ping to verify Groq and/or Ollama from admin settings."""
    try:
        text, provider = chat_completion(
            key_store,
            [{"role": "user", "content": 'Reply with exactly: {"status":"ok"}'}],
            temperature=0,
            max_tokens=32,
        )
        return {"success": True, "provider": provider, "response": text.strip()[:200]}
    except RuntimeError as exc:
        raise HTTPException(500, str(exc))


# ─── Geocoding ────────────────────────────────────────────────────────────────

@app.get("/api/geocode")
async def geocode_location_api(q: str):
    location = q.strip()
    if not location:
        raise HTTPException(400, "Location is required")
    lat, lng = geocode_location(location)
    return {"location": location, "lat": lat, "lng": lng}


# ─── User Settings ────────────────────────────────────────────────────────────

@app.get("/api/user/settings/{user_id}")
async def get_user_settings(user_id: str):
    row = db.user_settings_get(user_id)
    if row:
        return row
    return {"user_id": user_id, "cache_frequency": "weekly", "default_location": "", "children_ages": "", "default_search_radius": 10000}


@app.post("/api/user/settings")
async def update_user_settings(data: UserSettingsData):
    payload = {k: v for k, v in data.model_dump().items() if v is not None}
    db.user_settings_upsert(payload)
    return {"success": True}


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    db_ok = db.is_configured()
    return {
        "status": "ok",
        "version": "1.0.0",
        "timestamp": datetime.utcnow().isoformat(),
        "database": "neon" if db_ok else "not_configured",
        "ai": {
            **ai_status(key_store),
            "tavily_configured": bool(key_store.get_env("TAVILY_API_KEY")),
        },
    }
