-- =============================================
-- Migration: Add mkt_tasks table for Marketing department task management
-- Supports CMO, BM (Brand Manager), Thiết kế (Design), Content, Digital...
-- Formula matches NTB Excel standard:
--   HS CV      = urgency_score * importance_score * workload_score
--   total_score = urgency_score * importance_score * workload_score * status_score
-- Chạy 1 lần trong Supabase SQL Editor
-- =============================================

CREATE TABLE IF NOT EXISTS mkt_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position text NOT NULL DEFAULT 'khac',       -- 'cmo' | 'bm' | 'thiet_ke' | 'content' | 'digital' | 'khac'
  owner_label text,                            -- e.g. 'CMO', 'BM (Huệ)', 'THIẾT KẾ', 'Phối hợp TP R&D'
  assignee_id uuid REFERENCES profiles(id) ON DELETE SET NULL,

  project_group text,                          -- e.g. 'DỰ ÁN RA MẮT SẢN PHẨM GINKBRAIN'
  task_group text,                             -- e.g. 'Ưu tiên 1 — Nghiên cứu nền tảng'
  brand text,                                  -- e.g. 'GinkBrain', 'Gadacal', 'Chung'
  channel text NOT NULL DEFAULT 'chung',       -- 'etc' | 'otc' | 'chung'

  title text NOT NULL,
  success_criteria text,
  start_date date,
  due_date date,
  due_note text,                               -- e.g. 'Theo kế hoạch', 'Chờ chốt'

  time_year int NOT NULL,
  time_month int NOT NULL CHECK (time_month BETWEEN 1 AND 12),
  week_marks jsonb NOT NULL DEFAULT '{}'::jsonb,

  urgency_label text,
  urgency_score numeric NOT NULL DEFAULT 2,    -- Mức 1 = 3, Mức 2 = 2, Mức 3 = 1
  importance_label text,
  importance_score numeric NOT NULL DEFAULT 3, -- Tối quan trọng = 5, Quan trọng = 3, Bình thường = 1
  workload_label text,
  workload_score numeric NOT NULL DEFAULT 1,   -- Rất lớn = 3, Lớn = 2, Trung bình = 1, Nhỏ = 0.5
  hs_cv numeric GENERATED ALWAYS AS (urgency_score * importance_score * workload_score) STORED,

  status text NOT NULL DEFAULT 'chua_trien_khai', -- 'chua_trien_khai' | 'dang_trien_khai' | 'hoan_thanh' | 'tam_dung' | 'qua_han'
  status_label text NOT NULL DEFAULT 'Sự vụ: Chưa triển khai',
  status_score numeric NOT NULL DEFAULT 0,     -- Hoàn thành = 1, Đang triển khai = 0.3, Chưa triển khai = 0
  total_score numeric GENERATED ALWAYS AS (urgency_score * importance_score * workload_score * status_score) STORED,

  evaluation text,
  result_url text,
  notes text,

  import_batch_id uuid REFERENCES import_batches(id) ON DELETE SET NULL,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mkt_tasks_period ON mkt_tasks(time_year, time_month);
CREATE INDEX IF NOT EXISTS idx_mkt_tasks_position ON mkt_tasks(position);
CREATE INDEX IF NOT EXISTS idx_mkt_tasks_status ON mkt_tasks(status);
CREATE INDEX IF NOT EXISTS idx_mkt_tasks_brand ON mkt_tasks(brand);
CREATE INDEX IF NOT EXISTS idx_mkt_tasks_batch ON mkt_tasks(import_batch_id);

DROP TRIGGER IF EXISTS trg_mkt_tasks_updated_at ON mkt_tasks;
CREATE TRIGGER trg_mkt_tasks_updated_at
  BEFORE UPDATE ON mkt_tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE mkt_tasks ENABLE ROW LEVEL SECURITY;

-- Mọi user đã đăng nhập đều xem được kế hoạch MKT nội bộ
DROP POLICY IF EXISTS "mkt_tasks_read_all" ON mkt_tasks;
CREATE POLICY "mkt_tasks_read_all" ON mkt_tasks
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Admin / BĐH / Trưởng phòng toàn quyền
DROP POLICY IF EXISTS "mkt_tasks_admin_all" ON mkt_tasks;
CREATE POLICY "mkt_tasks_admin_all" ON mkt_tasks
  FOR ALL USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'bdi', 'truong_phong'))
  );

-- Nhân viên có thể thêm & cập nhật tiến độ công việc MKT
DROP POLICY IF EXISTS "mkt_tasks_staff_insert" ON mkt_tasks;
CREATE POLICY "mkt_tasks_staff_insert" ON mkt_tasks
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'bdi', 'truong_phong', 'staff'))
  );

DROP POLICY IF EXISTS "mkt_tasks_staff_update" ON mkt_tasks;
CREATE POLICY "mkt_tasks_staff_update" ON mkt_tasks
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'bdi', 'truong_phong', 'staff'))
  );
