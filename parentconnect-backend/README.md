# ParentConnect Backend

FastAPI backend for the ParentConnect app.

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

5. Copy `.env` and fill in your credentials:
   ```
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   GROQ_API_KEY=...
   GOOGLE_PLACES_API_KEY=...
   STRIPE_SECRET_KEY=...
   STRIPE_WEBHOOK_SECRET=...
   FRONTEND_URL=...
   ```

6. Run the Supabase SQL schema (see `schema.sql`)

7. Create a public Supabase Storage bucket named `event-images`

## Run

```bash
uvicorn main:app --reload --port 8000
```

## API Docs

Visit http://localhost:8000/docs for interactive Swagger UI.

## Supabase Schema

Run `schema.sql` in the Supabase SQL Editor.
