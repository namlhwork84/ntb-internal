-- =============================================
-- Migration: Add import_batches table & import_batch_id on coordination_tasks
-- Chạy 1 lần trong Supabase SQL Editor
-- =============================================

-- Lịch sử các lần upload / import dữ liệu
CREATE TABLE IF NOT EXISTS import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  file_name text,
  source text NOT NULL DEFAULT 'script', -- 'script' | 'web_upload'
  time_year int,
  time_month int,
  row_count int NOT NULL DEFAULT 0,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Gắn dấu lần upload cho từng công việc (tùy chọn, không ảnh hưởng dữ liệu cũ)
ALTER TABLE coordination_tasks
  ADD COLUMN IF NOT EXISTS import_batch_id uuid REFERENCES import_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_import_batch ON coordination_tasks(import_batch_id);
CREATE INDEX IF NOT EXISTS idx_tasks_time_month ON coordination_tasks(time_month);
CREATE INDEX IF NOT EXISTS idx_import_batches_created_at ON import_batches(created_at DESC);

-- RLS cho import_batches
ALTER TABLE import_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_manage_import_batches" ON import_batches;
CREATE POLICY "admin_manage_import_batches" ON import_batches
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'bdi'))
  );
