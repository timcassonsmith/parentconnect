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

Create `.env` in this folder:

```env
EXPO_PUBLIC_API_URL=http://<your-machine-ip>:8000
EXPO_PUBLIC_GOOGLE_CLIENT_ID=your_google_oauth_client_id.apps.googleusercontent.com
```

> **Note**: Use your machine's LAN IP address (not `localhost`) when testing on a physical device.

## Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create an OAuth 2.0 Client ID for **Web** (Expo uses web-based auth)
3. Add `https://auth.expo.io/@your-username/parentconnect` to Authorized redirect URIs
4. Paste the Client ID into `EXPO_PUBLIC_GOOGLE_CLIENT_ID`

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
│   └── client.ts            # Axios API client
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
