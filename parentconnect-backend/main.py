import os
import io
import re
import json
import uuid
import math
from typing import Optional
from datetime import datetime
from fastapi import FastAPI, HTTPException, File, UploadFile, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
import googlemaps
from groq import Groq
from supabase import create_client
import pytesseract
from PIL import Image
import cv2
import numpy as np
import stripe
import requests

load_dotenv()

app = FastAPI(title="ParentConnect API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

supabase = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
gmaps = googlemaps.Client(key=os.environ["GOOGLE_PLACES_API_KEY"])
groq_client = Groq(api_key=os.environ["GROQ_API_KEY"])
stripe.api_key = os.environ["STRIPE_SECRET_KEY"]

ADMIN_EMAILS = ["tim.casson.smith@gmail.com", "tim@cscentron.com"]


# ─── Helpers ──────────────────────────────────────────────────────────────────

def geocode_location(location: str):
    result = gmaps.geocode(location)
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
        result = supabase.table("admin_settings").select("value").eq("key", "default_cache_ttl_days").execute()
        if result.data:
            return int(result.data[0]["value"])
    except Exception:
        pass
    return 7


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


class UserSettingsData(BaseModel):
    user_id: str
    cache_frequency: Optional[str] = "weekly"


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

@app.post("/api/auth/google")
async def google_auth(req: GoogleAuthRequest):
    resp = requests.get(
        "https://oauth2.googleapis.com/tokeninfo",
        params={"id_token": req.id_token},
        timeout=10
    )
    if resp.status_code != 200:
        raise HTTPException(401, "Invalid Google token")

    data = resp.json()
    email = data.get("email")
    name = data.get("name")
    picture = data.get("picture")

    existing = supabase.table("users").select("*").eq("email", email).execute()
    if not existing.data:
        supabase.table("users").insert({
            "id": str(uuid.uuid4()),
            "email": email,
            "name": name,
            "picture": picture,
        }).execute()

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
        supabase.table("donations").insert({
            "user_id": req.user_id,
            "amount": req.amount,
            "stripe_session_id": session.id,
            "status": "pending",
        }).execute()
        return {"url": session.url}
    except Exception as e:
        raise HTTPException(400, str(e))


@app.post("/api/webhooks/stripe")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    webhook_secret = os.environ["STRIPE_WEBHOOK_SECRET"]
    try:
        event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
    except Exception:
        raise HTTPException(400, "Invalid webhook signature")

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        supabase.table("donations").update({"status": "completed"}).eq(
            "stripe_session_id", session["id"]
        ).execute()
    return {"status": "success"}


@app.get("/api/donations")
async def get_donations():
    result = supabase.table("donations").select("*").order("created_at", desc=True).execute()
    return {"donations": result.data}


# ─── Search ───────────────────────────────────────────────────────────────────

KEYWORD_MAP = {
    # Medical
    "GP": "GP general practitioner doctor",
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

    cached = supabase.table("cached_searches").select("*").eq("query", cache_key).execute()
    if cached.data:
        last_updated = cached.data[0]["last_updated"].replace("Z", "+00:00")
        try:
            age = (datetime.utcnow() - datetime.fromisoformat(last_updated.replace("+00:00", ""))).days
        except Exception:
            age = ttl_days + 1
        if age < ttl_days:
            return cached.data[0]["results"]

    lat, lng = geocode_location(req.location)
    keyword = KEYWORD_MAP.get(req.subcategory, req.subcategory)

    if req.asd_adhd_filter:
        keyword += " autism ASD ADHD sensory friendly"

    places = gmaps.places_nearby(location=(lat, lng), radius=req.radius, keyword=keyword)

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

    supabase.table("cached_searches").upsert({
        "query": cache_key,
        "results": response,
        "last_updated": datetime.utcnow().isoformat(),
        "ttl_days": ttl_days,
    }).execute()

    return response


# ─── Google Photo Proxy ───────────────────────────────────────────────────────

@app.get("/api/places/photo")
async def get_place_photo(photo_reference: str, max_width: int = 400):
    url = (
        f"https://maps.googleapis.com/maps/api/place/photo"
        f"?maxwidth={max_width}&photo_reference={photo_reference}"
        f"&key={os.environ['GOOGLE_PLACES_API_KEY']}"
    )
    return {"url": url}


# ─── Doctors & Therapists ─────────────────────────────────────────────────────

@app.get("/api/doctors/{place_id}")
async def get_doctors(place_id: str):
    place = gmaps.place(place_id, fields=["name", "formatted_address"])
    place_name = place.get("result", {}).get("name", "Medical Practice")
    place_address = place.get("result", {}).get("formatted_address", "")

    prompt = (
        f"Generate realistic profiles for 3 doctors at {place_name}, {place_address}. "
        "Return ONLY a JSON array (no markdown) with fields: "
        "name, qualifications, specialties (array), experience_years, bio, "
        "languages (array), accepting_new_patients (boolean)."
    )
    response = groq_client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=1500,
    )
    text = response.choices[0].message.content
    match = re.search(r"\[.*\]", text, re.DOTALL)
    try:
        doctors = json.loads(match.group()) if match else []
    except json.JSONDecodeError:
        doctors = []
    return {"doctors": doctors, "source": "groq", "practice": place_name}


@app.get("/api/therapists/{place_id}")
async def get_therapists(place_id: str):
    place = gmaps.place(place_id, fields=["name", "formatted_address"])
    place_name = place.get("result", {}).get("name", "Therapy Practice")
    place_address = place.get("result", {}).get("formatted_address", "")

    prompt = (
        f"Generate realistic profiles for 3 therapists at {place_name}, {place_address}. "
        "Return ONLY a JSON array (no markdown) with fields: "
        "name, qualifications, specialties (array), experience_years, bio, "
        "languages (array), accepting_new_patients (boolean)."
    )
    response = groq_client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=1500,
    )
    text = response.choices[0].message.content
    match = re.search(r"\[.*\]", text, re.DOTALL)
    try:
        therapists = json.loads(match.group()) if match else []
    except json.JSONDecodeError:
        therapists = []
    return {"therapists": therapists, "source": "groq", "practice": place_name}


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
    response = groq_client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        max_tokens=800,
    )
    text = response.choices[0].message.content
    match = re.search(r"\{.*\}", text, re.DOTALL)
    try:
        structured = json.loads(match.group()) if match else {}
    except json.JSONDecodeError:
        structured = {}

    file_path = f"event-images/{uuid.uuid4()}.jpg"
    try:
        supabase.storage.from_("event-images").upload(file_path, contents)
        image_url = supabase.storage.from_("event-images").get_public_url(file_path)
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
            geocode = gmaps.geocode(data.location)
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
    result = supabase.table("events").insert(record).execute()
    return {"success": True, "event_id": result.data[0]["id"]}


# ─── Events ───────────────────────────────────────────────────────────────────

@app.get("/api/events")
async def get_events(location: Optional[str] = None, event_type: Optional[str] = None):
    query = supabase.table("events").select("*").eq("status", "approved")
    if event_type:
        query = query.eq("type", event_type)
    if location:
        query = query.ilike("location", f"%{location}%")
    return {"events": query.execute().data}


@app.get("/api/admin/events")
async def get_all_events():
    result = supabase.table("events").select("*").order("submitted_at", desc=True).execute()
    return {"events": result.data}


@app.patch("/api/admin/events/{event_id}")
async def update_event_status(event_id: int, update: EventStatusUpdate):
    supabase.table("events").update({"status": update.status}).eq("id", event_id).execute()
    return {"success": True}


# ─── Admin Settings ───────────────────────────────────────────────────────────

@app.get("/api/admin/settings")
async def get_admin_settings():
    result = supabase.table("admin_settings").select("*").execute()
    return {row["key"]: row["value"] for row in result.data}


@app.post("/api/admin/settings")
async def update_admin_settings(settings: dict):
    for key, value in settings.items():
        supabase.table("admin_settings").upsert({"key": key, "value": str(value)}).execute()
    return {"success": True}


@app.get("/api/admin/api-keys")
async def get_api_keys():
    result = supabase.table("admin_settings").select("*").like("key", "api_%").execute()
    return {row["key"]: row["value"] for row in result.data}


@app.post("/api/admin/api-keys")
async def update_api_keys(update: ApiKeyUpdate):
    for key, value in update.keys.items():
        safe_key = f"api_{key}" if not key.startswith("api_") else key
        supabase.table("admin_settings").upsert({"key": safe_key, "value": str(value)}).execute()
    return {"success": True}


# ─── User Settings ────────────────────────────────────────────────────────────

@app.get("/api/user/settings/{user_id}")
async def get_user_settings(user_id: str):
    result = supabase.table("user_settings").select("*").eq("user_id", user_id).execute()
    if result.data:
        return result.data[0]
    return {"user_id": user_id, "cache_frequency": "weekly"}


@app.post("/api/user/settings")
async def update_user_settings(data: UserSettingsData):
    supabase.table("user_settings").upsert(data.model_dump()).execute()
    return {"success": True}


# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health():
    return {"status": "ok", "version": "1.0.0", "timestamp": datetime.utcnow().isoformat()}
