import { createClient, SupabaseAuthAdapter } from '@neondatabase/neon-js'

/**
 * Neon Data API client (same pattern as melodycare).
 * ParentConnect stores data via the FastAPI backend (DATABASE_URL + psycopg2).
 * Enable EXPO_PUBLIC_NEON_* env vars only if you add direct cloud sync later.
 */
const authUrl = process.env.EXPO_PUBLIC_NEON_AUTH_URL
const dataApiUrl = process.env.EXPO_PUBLIC_NEON_DATA_API_URL

export const isNeonConfigured = Boolean(authUrl && dataApiUrl)

let client: ReturnType<typeof createClient> | null = null

export function getNeon() {
  if (!isNeonConfigured) return null
  if (!client) {
    client = createClient({
      auth: {
        url: authUrl!,
        adapter: SupabaseAuthAdapter(),
      },
      dataApi: {
        url: dataApiUrl!,
      },
    })
  }
  return client
}

export type NeonUser = {
  id: string
  email?: string | null
}
