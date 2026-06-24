-- ParentConnect Supabase Schema
-- Run this in the Supabase SQL Editor

CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT,
  description TEXT,
  date TEXT,
  day_of_week TEXT,
  start_time TEXT,
  end_time TEXT,
  location TEXT,
  price TEXT,
  image_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  submitted_by TEXT,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS cached_searches (
  id SERIAL PRIMARY KEY,
  query TEXT UNIQUE,
  results JSONB,
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  ttl_days INTEGER DEFAULT 7
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  cache_frequency TEXT DEFAULT 'weekly'
);

CREATE TABLE IF NOT EXISTS admin_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

INSERT INTO admin_settings (key, value) VALUES ('default_cache_ttl_days', '7')
  ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  picture TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS donations (
  id SERIAL PRIMARY KEY,
  user_id TEXT,
  amount INTEGER NOT NULL,
  currency TEXT DEFAULT 'aud',
  stripe_session_id TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
