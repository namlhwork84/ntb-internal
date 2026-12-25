-- =============================================
-- Migration: Add mkt_position column to profiles
-- Allows linking each user account to a specific MKT position
-- ('cmo' | 'bm' | 'thiet_ke' | 'content' | 'digital' | 'khac')
-- Chạy 1 lần trong Supabase SQL Editor
-- =============================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS mkt_position text;

CREATE INDEX IF NOT EXISTS idx_profiles_mkt_position ON profiles(mkt_position);
