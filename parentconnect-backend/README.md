# ParentConnect Backend

FastAPI backend for the ParentConnect app. Uses **[Neon](https://neon.tech)** PostgreSQL (free tier, no credit card).

## Setup

1. Install Python 3.11+
2. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Install Tesseract OCR:
   - **Windows**: Download from https://github.com/UB-Mannheim/tesseract/wiki
   - **macOS**: `brew install tesseract`
   - **Linux**: `sudo apt install tesseract-ocr`

5. Create a Neon project at [console.neon.tech](https://console.neon.tech) and run `neon/schema.sql` in the SQL Editor.

6. Copy `.env.example` to `.env` and fill in credentials:
   ```
   DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
   ENCRYPTION_KEY=...          # Fernet key for encrypting admin API keys in DB
   GROQ_API_KEY=...
   GOOGLE_PLACES_API_KEY=...
   STRIPE_SECRET_KEY=...
   STRIPE_WEBHOOK_SECRET=...
   FRONTEND_URL=...
   PUBLIC_API_URL=http://YOUR-WIFI-IP:8000
   GOOGLE_OAUTH_CLIENT_ID=...
   GOOGLE_OAUTH_CLIENT_SECRET=...
   ```

   Generate `ENCRYPTION_KEY`:
   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

   `DATABASE_URL` and `ENCRYPTION_KEY` must stay in `.env` (server bootstrap). Other API keys
   can be managed via the in-app Admin portal and are stored encrypted in `admin_settings`.

## Run

```powershell
.\start-backend.ps1
```

Or manually:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## API Docs

Visit http://localhost:8000/docs for interactive Swagger UI.

## Database

- Schema: `../neon/schema.sql` (run in Neon SQL Editor)
- Event images are stored locally under `uploads/event-images/` and served at `/uploads/event-images/`

Full setup guide for all projects: `C:\Users\tim\Projects\DATABASE-GUIDE.md`
