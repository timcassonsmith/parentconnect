import axios from 'axios';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

const client = axios.create({ baseURL: API_URL, timeout: 30000 });

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const detail = err.response?.data?.detail;
    if (detail) {
      err.message = typeof detail === 'string' ? detail : JSON.stringify(detail);
    } else if (status) {
      err.message = `Server error (${status}). Check the backend terminal for details.`;
    }
    return Promise.reject(err);
  },
);

client.interceptors.request.use((config) => {
  if (authToken && config.url?.includes('/api/admin')) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  if (authToken && config.url === '/api/donations') {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

export interface SearchResult {
  business_id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  category: string;
  subcategory: string;
  rating?: number;
  user_ratings_total?: number;
  place_id: string;
  photo_reference?: string;
  distance_meters: number;
  source: string;
  open_now?: boolean;
}

export interface Doctor {
  name: string;
  qualifications: string;
  specialties: string[];
  experience_years: number;
  bio: string;
  languages: string[];
  accepting_new_patients: boolean;
  interests?: string[];
}

export interface EventData {
  type?: string;
  title?: string;
  description?: string;
  date?: string;
  day_of_week?: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  price?: string;
  image_url?: string;
  user_id?: string;
}

export interface CommunityEvent {
  id: string;
  event_id?: number;
  name: string;
  description?: string;
  address: string;
  date?: string;
  day_of_week?: string;
  start_time?: string;
  end_time?: string;
  price?: string;
  image_url?: string;
  event_type?: string;
  latitude?: number;
  longitude?: number;
  distance_meters?: number;
  source: 'community' | 'ai_search';
  source_url?: string;
  result_type: 'event';
  category: string;
}

export interface ActivityVenue {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  rating?: number;
  user_ratings_total?: number;
  place_id: string;
  photo_reference?: string;
  distance_meters: number;
  source: 'google_places';
  result_type: 'venue';
  category: string;
  open_now?: boolean;
}

export interface ActivityPlanResponse {
  venues: ActivityVenue[];
  events: CommunityEvent[];
  center: { lat: number; lng: number };
  total_venues: number;
  total_events: number;
  ai_events_count?: number;
  ai_search_status?: string;
  filters: Record<string, unknown>;
}

export interface PlaceDetails {
  place_id: string;
  name?: string;
  address?: string;
  phone?: string;
  website?: string;
  rating?: number;
  user_ratings_total?: number;
  open_now?: boolean;
  weekday_hours: string[];
  photos: string[];
}

export const api = {
  // Auth
  googleAuth: (idToken: string) =>
    client.post('/api/auth/google', { id_token: idToken }).then((r) => r.data),

  // Search
  searchServices: (
    location: string,
    category: string,
    subcategory: string,
    radius = 10000,
    asdAdhd = false,
  ) =>
    client
      .post('/api/services/search', {
        location,
        category,
        subcategory,
        radius,
        asd_adhd_filter: asdAdhd,
      })
      .then((r) => r.data),

  // Doctors & Therapists
  getDoctors: (placeId: string) =>
    client.get(`/api/doctors/${placeId}`).then((r) => r.data),

  getTherapists: (placeId: string) =>
    client.get(`/api/therapists/${placeId}`).then((r) => r.data),

  getPlaceDetails: (placeId: string) =>
    client.get(`/api/places/${placeId}/details`).then((r) => r.data as PlaceDetails),

  // Snap & Save
  submitEvent: (imageUri: string, eventType: string) => {
    const fd = new FormData();
    const filename = imageUri.split('/').pop() || 'photo.jpg';
    fd.append('file', { uri: imageUri, name: filename, type: 'image/jpeg' } as any);
    fd.append('event_type', eventType);
    return client
      .post('/api/submit-event', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },

  confirmEvent: (data: EventData) =>
    client.post('/api/events/confirm', data).then((r) => r.data),

  getEvents: (location?: string, eventType?: string) =>
    client
      .get('/api/events', { params: { location, event_type: eventType } })
      .then((r) => r.data),

  // Activity Planner (What's On)
  planActivities: (params: {
    location: string;
    category?: string;
    activity_mode?: 'family' | 'local';
    radius?: number;
    asd_adhd_filter?: boolean;
    vibe?: string;
    date_from?: string;
    date_to?: string;
  }) =>
    client.post('/api/activities/plan', params).then((r) => r.data as ActivityPlanResponse),

  // Admin
  getAllEvents: () =>
    client.get('/api/admin/events').then((r) => r.data),

  updateEventStatus: (eventId: number, status: string) =>
    client.patch(`/api/admin/events/${eventId}`, { status }).then((r) => r.data),

  getAdminSettings: () =>
    client.get('/api/admin/settings').then((r) => r.data),

  updateAdminSettings: (settings: Record<string, string>) =>
    client.post('/api/admin/settings', settings).then((r) => r.data),

  getApiKeys: () =>
    client.get('/api/admin/api-keys').then((r) => r.data),

  updateApiKeys: (keys: Record<string, string>) =>
    client.post('/api/admin/api-keys', { keys }).then((r) => r.data),

  getDonations: () =>
    client.get('/api/donations').then((r) => r.data),

  // Donations
  createDonation: (amount: number, userId?: string) =>
    client.post('/api/donations/create', { amount, user_id: userId }).then((r) => r.data),

  // User Settings
  getUserSettings: (userId: string) =>
    client.get(`/api/user/settings/${userId}`).then((r) => r.data),

  updateUserSettings: (data: {
    user_id: string;
    cache_frequency?: string;
    default_location?: string;
    children_ages?: string;
    default_search_radius?: number;
  }) =>
    client.post('/api/user/settings', data).then((r) => r.data),

  geocode: (location: string) =>
    client.get('/api/geocode', { params: { q: location } }).then((r) => r.data as {
      location: string;
      lat: number;
      lng: number;
    }),

  health: () => client.get('/api/health').then((r) => r.data),

  testAi: () => client.post('/api/admin/ai-test').then((r) => r.data),
};
