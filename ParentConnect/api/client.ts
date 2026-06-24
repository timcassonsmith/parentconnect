import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

const client = axios.create({ baseURL: API_URL, timeout: 30000 });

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

  updateUserSettings: (data: { user_id: string; cache_frequency: string }) =>
    client.post('/api/user/settings', data).then((r) => r.data),

  health: () => client.get('/api/health').then((r) => r.data),
};
