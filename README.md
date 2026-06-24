# ParentConnect – Monorepo

```
ParentConnect/
├── parentconnect-backend/   ← FastAPI Python backend
│   ├── main.py
│   ├── requirements.txt
│   ├── schema.sql
│   ├── .env                 ← fill in your keys
│   └── README.md
└── ParentConnect/           ← Expo React Native frontend
    ├── app/
    ├── api/
    ├── constants/
    ├── context/
    ├── .env                 ← fill in your keys
    └── README.md
```

## Getting Started

### 1. Backend

```bash
cd parentconnect-backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
# Fill in .env, then:
uvicorn main:app --reload --port 8000
```

### 2. Supabase

Run `parentconnect-backend/schema.sql` in your Supabase SQL Editor.
Create a **public** storage bucket named `event-images`.

### 3. Frontend

```bash
cd ParentConnect
npm install
# Fill in .env, then:
npm start
```

See each sub-folder README for full setup instructions.
