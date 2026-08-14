# ParentConnect – Monorepo

```
ParentConnect/
├── parentconnect-backend/   ← FastAPI Python backend (Neon PostgreSQL)
│   ├── main.py
│   ├── database.py
│   ├── requirements.txt
│   ├── .env                 ← fill in your keys
│   └── README.md
├── neon/
│   └── schema.sql           ← run in Neon SQL Editor
└── ParentConnect/           ← Expo React Native frontend
    ├── app/
    ├── api/
    ├── constants/
    ├── context/
    ├── .env                 ← fill in your keys
    └── README.md
```

## Getting Started

### 1. Neon database

1. Create a free project at [console.neon.tech](https://console.neon.tech) (no credit card)
2. **SQL Editor** → paste and run `neon/schema.sql`
3. Copy the connection string → `DATABASE_URL` in `parentconnect-backend/.env`

Full guide: `C:\Users\tim\Projects\DATABASE-GUIDE.md`

### 2. Backend

```bash
cd parentconnect-backend
python -m venv venv
venv\Scripts\activate          # Windows
pip install -r requirements.txt
# Fill in .env, then:
.\start-backend.ps1
```

### 3. Frontend

```bash
cd ParentConnect
npm install --legacy-peer-deps
# Fill in .env, then:
npm start
```

See each sub-folder README for full setup instructions.
