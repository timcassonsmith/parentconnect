# ParentConnect – React Native Frontend

Expo (React Native + TypeScript) frontend for ParentConnect.

## Quick Start

```bash
cd ParentConnect
npm install
npm start
```

Scan the QR code with Expo Go on your phone, or press `a` for Android emulator / `i` for iOS simulator.

## Environment Variables

Create `.env` in this folder (see `.env.example`):

```env
EXPO_PUBLIC_API_URL=http://<your-machine-ip>:8000
EXPO_PUBLIC_GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

Database is **Neon PostgreSQL** via the FastAPI backend — not Supabase. Set `DATABASE_URL` in `parentconnect-backend/.env` (see `../neon/schema.sql` and `C:\Users\tim\Projects\DATABASE-GUIDE.md`).

Optional future direct sync (same as MelodyCare):

```env
EXPO_PUBLIC_NEON_AUTH_URL=https://xxx.neonauth.region.aws.neon.tech/dbname/auth
EXPO_PUBLIC_NEON_DATA_API_URL=https://xxx.neon.tech/rest/v1
```

> **Note**: Use your machine's LAN IP address (not `localhost`) when testing on a physical device.

## Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create an OAuth 2.0 Client ID for **Web** (Expo uses web-based auth)
3. Add your backend OAuth callback to Google Cloud Console (see auth screen dev box), e.g. `http://<your-ip>:8000/api/auth/google/callback`
4. Paste the Client ID into `EXPO_PUBLIC_GOOGLE_CLIENT_ID` and matching `GOOGLE_OAUTH_CLIENT_ID` / `GOOGLE_OAUTH_CLIENT_SECRET` in `parentconnect-backend/.env`

## Project Structure

```
ParentConnect/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx      # Tab bar configuration
│   │   ├── index.tsx        # Home screen
│   │   ├── search.tsx       # Search results
│   │   ├── snap.tsx         # Snap & Save (OCR)
│   │   └── settings.tsx     # User settings
│   ├── service/
│   │   └── [id].tsx         # Service detail
│   ├── admin/
│   │   └── index.tsx        # Admin portal
│   ├── auth.tsx             # Google sign-in
│   ├── donation.tsx         # Donations (Stripe)
│   └── _layout.tsx          # Root layout
├── api/
│   ├── client.ts            # Axios API client
│   └── neon.ts              # Re-exports lib/neon.ts
├── lib/
│   └── neon.ts              # @neondatabase/neon-js (optional direct sync)
├── constants/
│   ├── theme.ts             # Colors, spacing, shadows
│   └── categories.ts        # Category definitions
└── context/
    └── AuthContext.tsx      # Auth state
```

## Features

- **Home**: Category grid, location search, Snap & Save FAB, Donate CTA
- **Search**: Subcategory chips, radius filter, ASD/ADHD toggle, Google Places results
- **Service Detail**: Directions, call, website; AI-generated doctor/therapist profiles
- **Snap & Save**: Camera/gallery → OCR → AI extraction → form review → submit
- **Auth**: Google OAuth via expo-auth-session
- **Donation**: Preset & custom amounts → Stripe Checkout
- **Admin Portal**: Event moderation, donation history, settings, API key management
- **Settings**: Cache frequency, profile, admin link

## Admin Access

Admin access is restricted to:
- `tim.casson.smith@gmail.com`
- `tim@cscentron.com`

These are configured in `parentconnect-backend/main.py`.
