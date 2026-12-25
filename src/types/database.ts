export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type TaskStatus =
  | 'chua_hoan_thanh'
  | 'dang_trien_khai'
  | 'da_hoan_thanh'
  | 'cho_phoi_hop'
  | 'tam_dung'
  | 'qua_han'

export type UserRole = 'admin' | 'bdi' | 'truong_phong' | 'staff' | 'viewer'

export type Recurrence = 'none' | 'weekly' | 'monthly' | 'meeting_schedule'

export type ResultQuality = 'dat_chuan' | 'vuot_chuan' | 'khong_dat' | 'dat_mot_phan'

export type MktPosition = 'cmo' | 'bm' | 'thiet_ke' | 'content' | 'digital' | 'khac'

export type MktChannel = 'etc' | 'otc' | 'chung'

export type MktStatus =
  | 'chua_trien_khai'
  | 'dang_trien_khai'
  | 'hoan_thanh'
  | 'tam_dung'
  | 'qua_han'

export interface Database {
  public: {
    Tables: {
      departments: {
        Row: {
          id: string
          code: string
          name: string
          color: string | null
          created_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          color?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          color?: string | null
          created_at?: string
        }
      }
      profiles: {
        Row: {
          id: string
          full_name: string
          department_id: string | null
          role: UserRole
          phone: string | null
          is_active: boolean
          mkt_position: MktPosition | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          department_id?: string | null
          role?: UserRole
          phone?: string | null
          is_active?: boolean
          mkt_position?: MktPosition | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          department_id?: string | null
          role?: UserRole
          phone?: string | null
          is_active?: boolean
          mkt_position?: MktPosition | null
          created_at?: string
          updated_at?: string
        }
      }
      plans: {
        Row: {
          id: string
          title: string
          type: 'year' | 'quarter' | 'month' | 'week'
          year: number
          quarter: number | null
          month: number | null
          week: number | null
          department_id: string | null
          owner_id: string | null
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          title: string
          type: 'year' | 'quarter' | 'month' | 'week'
          year: number
          quarter?: number | null
          month?: number | null
          week?: number | null
          department_id?: string | null
          owner_id?: string | null
          status?: string
          created_at?: string
        }
        Update: {
          id?: string
          title?: string
          type?: 'year' | 'quarter' | 'month' | 'week'
          year?: number
          quarter?: number | null
          month?: number | null
          week?: number | null
          department_id?: string | null
          owner_id?: string | null
          status?: string
          created_at?: string
        }
      }
      coordination_tasks: {
        Row: {
          id: string
          code: string | null
          request_department_id: string
          execute_department_id: string
          request_user_id: string
          assignee_id: string | null
          supervisor_ids: string[] | null
          plan_id: string | null
          task_group: string | null
          title: string
          success_criteria: string | null
          description: string | null
          attachment_url: string | null
          time_quarter: number | null
          time_month: number | null
          time_week: string | null
          due_date: string | null
          second_due_date: string | null
          second_due_reason: string | null
          recurrence: Recurrence
          priority_urgency: number
          priority_importance: number
          priority_workload: number
          total_score: number | null
          progress_percent: number
          status: TaskStatus
          result_summary: string | null
          result_url: string | null
          result_quality: ResultQuality | null
          confirmed_at: string | null
          confirmed_by: string | null
          notes: string | null
          import_batch_id: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code?: string | null
          request_department_id: string
          execute_department_id: string
          request_user_id: string
          assignee_id?: string | null
          supervisor_ids?: string[] | null
          plan_id?: string | null
          task_group?: string | null
          title: string
          success_criteria?: string | null
          description?: string | null
          attachment_url?: string | null
          time_quarter?: number | null
          time_month?: number | null
          time_week?: string | null
          due_date?: string | null
          second_due_date?: string | null
          second_due_reason?: string | null
          recurrence?: Recurrence
          priority_urgency?: number
          priority_importance?: number
          priority_workload?: number
          progress_percent?: number
          status?: TaskStatus
          result_summary?: string | null
          result_url?: string | null
          result_quality?: ResultQuality | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          notes?: string | null
          import_batch_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string | null
          request_department_id?: string
          execute_department_id?: string
          request_user_id?: string
          assignee_id?: string | null
          supervisor_ids?: string[] | null
          plan_id?: string | null
          task_group?: string | null
          title?: string
          success_criteria?: string | null
          description?: string | null
          attachment_url?: string | null
          time_quarter?: number | null
          time_month?: number | null
          time_week?: string | null
          due_date?: string | null
          second_due_date?: string | null
          second_due_reason?: string | null
          recurrence?: Recurrence
          priority_urgency?: number
          priority_importance?: number
          priority_workload?: number
          progress_percent?: number
          status?: TaskStatus
          result_summary?: string | null
          result_url?: string | null
          result_quality?: ResultQuality | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          notes?: string | null
          import_batch_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      task_history: {
        Row: {
          id: string
          task_id: string
          user_id: string | null
          action: string
          old_value: Json | null
          new_value: Json | null
          note: string | null
          created_at: string
        }
        Insert: {
          id?: string
          task_id: string
          user_id?: string | null
          action: string
          old_value?: Json | null
          new_value?: Json | null
          note?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          task_id?: string
          user_id?: string | null
          action?: string
          old_value?: Json | null
          new_value?: Json | null
          note?: string | null
          created_at?: string
        }
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          task_id: string | null
          type: string
          title: string
          message: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          task_id?: string | null
          type: string
          title: string
          message?: string | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          task_id?: string | null
          type?: string
          title?: string
          message?: string | null
          is_read?: boolean
          created_at?: string
        }
      }
      import_batches: {
        Row: {
          id: string
          label: string
          file_name: string | null
          source: string
          time_year: number | null
          time_month: number | null
          row_count: number
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          label: string
          file_name?: string | null
          source?: string
          time_year?: number | null
          time_month?: number | null
          row_count?: number
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          label?: string
          file_name?: string | null
          source?: string
          time_year?: number | null
          time_month?: number | null
          row_count?: number
          created_by?: string | null
          created_at?: string
        }
      }
      mkt_tasks: {
        Row: {
          id: string
          position: MktPosition
          owner_label: string | null
          assignee_id: string | null
          project_group: string | null
          task_group: string | null
          brand: string | null
          channel: MktChannel
          title: string
          success_criteria: string | null
          start_date: string | null
          due_date: string | null
          due_note: string | null
          time_year: number
          time_month: number
          week_marks: Record<string, string>
          urgency_label: string | null
          urgency_score: number
          importance_label: string | null
          importance_score: number
          workload_label: string | null
          workload_score: number
          hs_cv: number
          status: MktStatus
          status_label: string
          status_score: number
          total_score: number
          evaluation: string | null
          result_url: string | null
          notes: string | null
          import_batch_id: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          position?: MktPosition
          owner_label?: string | null
          assignee_id?: string | null
          project_group?: string | null
          task_group?: string | null
          brand?: string | null
          channel?: MktChannel
          title: string
          success_criteria?: string | null
          start_date?: string | null
          due_date?: string | null
          due_note?: string | null
          time_year: number
          time_month: number
          week_marks?: Record<string, string>
          urgency_label?: string | null
          urgency_score?: number
          importance_label?: string | null
          importance_score?: number
          workload_label?: string | null
          workload_score?: number
          status?: MktStatus
          status_label?: string
          status_score?: number
          evaluation?: string | null
          result_url?: string | null
          notes?: string | null
          import_batch_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          position?: MktPosition
          owner_label?: string | null
          assignee_id?: string | null
          project_group?: string | null
          task_group?: string | null
          brand?: string | null
          channel?: MktChannel
          title?: string
          success_criteria?: string | null
          start_date?: string | null
          due_date?: string | null
          due_note?: string | null
          time_year?: number
          time_month?: number
          week_marks?: Record<string, string>
          urgency_label?: string | null
          urgency_score?: number
          importance_label?: string | null
          importance_score?: number
          workload_label?: string | null
          workload_score?: number
          status?: MktStatus
          status_label?: string
          status_score?: number
          evaluation?: string | null
          result_url?: string | null
          notes?: string | null
          import_batch_id?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}

// Convenience types
export type Department = Database['public']['Tables']['departments']['Row']
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Plan = Database['public']['Tables']['plans']['Row']
export type CoordinationTask = Database['public']['Tables']['coordination_tasks']['Row']
export type TaskHistory = Database['public']['Tables']['task_history']['Row']
export type Notification = Database['public']['Tables']['notifications']['Row']
export type ImportBatch = Database['public']['Tables']['import_batches']['Row']

// Joined types for components
export type CoordinationTaskWithRelations = CoordinationTask & {
  execute_department: Department | null
  request_department: Department | null
  assignee: Profile | null
  request_user: Profile | null
}

export const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; dot: string }> = {
  chua_hoan_thanh: {
    label: 'Chưa hoàn thành',
    color: 'bg-red-50 text-red-700 border-red-300',
    dot: 'bg-red-500',
  },
  dang_trien_khai: {
    label: 'Đang triển khai',
    color: 'bg-amber-50 text-amber-700 border-amber-300',
    dot: 'bg-amber-500',
  },
  da_hoan_thanh: {
    label: 'Đã hoàn thành',
    color: 'bg-green-50 text-green-700 border-green-300',
    dot: 'bg-green-500',
  },
  cho_phoi_hop: {
    label: 'Chờ phối hợp',
    color: 'bg-blue-50 text-blue-700 border-blue-300',
    dot: 'bg-blue-500',
  },
  tam_dung: {
    label: 'Tạm dừng',
    color: 'bg-gray-100 text-gray-600 border-gray-300',
    dot: 'bg-gray-400',
  },
  qua_han: {
    label: 'Quá hạn',
    color: 'bg-red-100 text-red-800 border-red-400',
    dot: 'bg-red-600',
  },
}

export const DEPT_BADGE_CONFIG: Record<string, string> = {
  MKT: 'bg-blue-50 text-blue-800 border-blue-200',
  OTC: 'bg-green-50 text-green-800 border-green-200',
  ETC: 'bg-amber-50 text-amber-800 border-amber-200',
  HCNS: 'bg-purple-50 text-purple-800 border-purple-200',
  TCKT: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SA: 'bg-orange-50 text-orange-800 border-orange-200',
  RD: 'bg-pink-50 text-pink-800 border-pink-200',
  BDH: 'bg-gray-50 text-gray-800 border-gray-200',
  MKT_text: 'text-blue-800',
}

export const TASK_GROUPS_BY_DEPT: Record<string, string[]> = {
  HCNS: ['Tuyển dụng', 'Vinh Danh'],
  TCKT: ['Dữ liệu', 'Thanh toán'],
  OTC: ['Họp đánh giá KQ', 'Hoạt động thúc đẩy bán', 'Hội thảo', 'CSKH', 'Khảo sát'],
  ETC: ['Hoạt động thúc đẩy bán', 'CSKH', 'Hội thảo'],
  SA: ['Ban hành văn bản', 'Mua sắm CCDC', 'In ấn – Cấp phát'],
  RD: ['Triển khai SP', 'Thiết kế nhãn bao bì', 'Khảo sát'],
  MKT: ['Kế hoạch MKT', 'Chiến dịch', 'Nội dung'],
}

export type MktTask = Database['public']['Tables']['mkt_tasks']['Row']

export const MKT_POSITION_CONFIG: Record<MktPosition, { label: string; shortLabel: string; color: string }> = {
  cmo:      { label: 'CMO',          shortLabel: 'CMO',      color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  bm:       { label: 'Brand Manager (BM)', shortLabel: 'BM', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  thiet_ke: { label: 'Thiết kế',     shortLabel: 'Thiết kế', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  content:  { label: 'Content',      shortLabel: 'Content',  color: 'bg-teal-50 text-teal-700 border-teal-200' },
  digital:  { label: 'Digital',      shortLabel: 'Digital',  color: 'bg-amber-50 text-amber-700 border-amber-200' },
  khac:     { label: 'Vị trí khác',  shortLabel: 'Khác',     color: 'bg-gray-50 text-gray-700 border-gray-200' },
}

export const MKT_CHANNEL_CONFIG: Record<MktChannel, { label: string; color: string }> = {
  etc:   { label: 'ETC',   color: 'bg-amber-50 text-amber-800 border-amber-200' },
  otc:   { label: 'OTC',   color: 'bg-green-50 text-green-800 border-green-200' },
  chung: { label: 'Chung', color: 'bg-slate-50 text-slate-600 border-slate-200' },
}

export const MKT_STATUS_CONFIG: Record<
  MktStatus,
  { label: string; excelLabel: string; defaultScore: number; color: string; dot: string }
> = {
  chua_trien_khai: {
    label: 'Chưa triển khai',
    excelLabel: 'Sự vụ: Chưa triển khai',
    defaultScore: 0,
    color: 'bg-gray-50 text-gray-700 border-gray-300',
    dot: 'bg-gray-400',
  },
  dang_trien_khai: {
    label: 'Đang triển khai',
    excelLabel: 'Sự vụ: Đang triển khai',
    defaultScore: 0.3,
    color: 'bg-amber-50 text-amber-700 border-amber-300',
    dot: 'bg-amber-500',
  },
  hoan_thanh: {
    label: 'Hoàn thành',
    excelLabel: 'Sự vụ: Hoàn thành',
    defaultScore: 1,
    color: 'bg-green-50 text-green-700 border-green-300',
    dot: 'bg-green-500',
  },
  tam_dung: {
    label: 'Tạm dừng',
    excelLabel: 'Sự vụ: Tạm dừng',
    defaultScore: 0,
    color: 'bg-slate-100 text-slate-600 border-slate-300',
    dot: 'bg-slate-400',
  },
  qua_han: {
    label: 'Quá hạn',
    excelLabel: 'Sự vụ: Quá hạn',
    defaultScore: 0,
    color: 'bg-red-50 text-red-700 border-red-300',
    dot: 'bg-red-500',
  },
}

export const MKT_URGENCY_OPTIONS = [
  { label: 'Mức 1', score: 3 },
  { label: 'Mức 2', score: 2 },
  { label: 'Mức 3', score: 1 },
]

export const MKT_IMPORTANCE_OPTIONS = [
  { label: 'Tối quan trọng', score: 5 },
  { label: 'Quan trọng', score: 3 },
  { label: 'Bình thường', score: 1 },
]

export const MKT_WORKLOAD_OPTIONS = [
  { label: 'Rất lớn', score: 3 },
  { label: 'Lớn', score: 2 },
  { label: 'Trung bình', score: 1 },
  { label: 'Nhỏ', score: 0.5 },
]
