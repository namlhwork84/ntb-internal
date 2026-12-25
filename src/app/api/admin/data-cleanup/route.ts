import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import type { Database, ImportBatch } from '@/types/database'

const CHUNK_SIZE = 200

type CleanupScope = 'month' | 'batch'
type CleanupMode = 'preview' | 'export' | 'delete'

interface CleanupRequestBody {
  mode: CleanupMode
  scope: CleanupScope
  year?: number
  month?: number
  batchId?: string
  confirm?: string
}

interface TaskSummaryRow {
  id: string
  title: string
  time_month: number | null
  due_date: string | null
  created_at: string
  plan_id: string | null
  import_batch_id?: string | null
}

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Thiếu cấu hình NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY.')
  }
  return createServiceClient<Database>(url, key)
}

function isMissingSchemaError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  if (err.code === '42P01' || err.code === '42703' || err.code === 'PGRST205' || err.code === 'PGRST204') {
    return true
  }
  const msg = (err.message ?? '').toLowerCase()
  return msg.includes('import_batches') || msg.includes('import_batch_id')
}

function chunkArray<T>(items: T[], size = CHUNK_SIZE): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

function resolveTaskYearMonth(
  task: TaskSummaryRow,
  planYearById: Map<string, number>
): { year: number; month: number } | null {
  const planYear = task.plan_id ? planYearById.get(task.plan_id) : undefined
  const dateSource = task.due_date || task.created_at
  const parsedDate = dateSource ? new Date(dateSource) : null
  const fallbackYear = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.getUTCFullYear() : null
  const fallbackMonth = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.getUTCMonth() + 1 : null

  const year = planYear ?? fallbackYear
  const month = task.time_month ?? fallbackMonth

  if (!year || !month) return null
  return { year, month }
}

async function requireAdmin() {
  const supabase = await createServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { error: NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 }) }
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single()

  if (profileError || !profile) {
    return { error: NextResponse.json({ error: 'Không tìm thấy hồ sơ người dùng.' }, { status: 403 }) }
  }

  if ((profile as { role: string }).role !== 'admin') {
    return { error: NextResponse.json({ error: 'Chỉ quản trị viên (admin) mới có quyền thực hiện thao tác này.' }, { status: 403 }) }
  }

  return { userId: user.id }
}

async function loadMatchedTaskIds(
  adminClient: ReturnType<typeof getServiceClient>,
  body: CleanupRequestBody
): Promise<{ ids: string[]; titles: string[]; error?: string }> {
  if (body.scope === 'batch') {
    if (!body.batchId) {
      return { ids: [], titles: [], error: 'Vui lòng chọn lần upload cần xóa.' }
    }
    const { data, error } = await adminClient
      .from('coordination_tasks')
      .select('id, title')
      .eq('import_batch_id', body.batchId)

    if (error) {
      return {
        ids: [],
        titles: [],
        error: isMissingSchemaError(error)
          ? 'Cơ sở dữ liệu chưa cập nhật bảng import_batches. Vui lòng chạy file migration SQL trên Supabase trước.'
          : error.message,
      }
    }

    const rows = (data ?? []) as { id: string; title: string }[]
    return {
      ids: rows.map((r) => r.id),
      titles: rows.slice(0, 5).map((r) => r.title),
    }
  }

  // scope === 'month'
  const year = Number(body.year)
  const month = Number(body.month)
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
    return { ids: [], titles: [], error: 'Tháng hoặc năm không hợp lệ.' }
  }

  const [{ data: plansData, error: plansError }, { data: tasksData, error: tasksError }] = await Promise.all([
    adminClient.from('plans').select('id, year'),
    adminClient.from('coordination_tasks').select('id, title, time_month, due_date, created_at, plan_id'),
  ])

  if (plansError) return { ids: [], titles: [], error: plansError.message }
  if (tasksError) return { ids: [], titles: [], error: tasksError.message }

  const planYearById = new Map<string, number>()
  for (const p of (plansData ?? []) as { id: string; year: number }[]) {
    planYearById.set(p.id, p.year)
  }

  const matched = ((tasksData ?? []) as TaskSummaryRow[]).filter((task) => {
    const ym = resolveTaskYearMonth(task, planYearById)
    return ym !== null && ym.year === year && ym.month === month
  })

  return {
    ids: matched.map((t) => t.id),
    titles: matched.slice(0, 5).map((t) => t.title),
  }
}

export async function GET() {
  const auth = await requireAdmin()
  if ('error' in auth) return auth.error

  try {
    const adminClient = getServiceClient()

    const [{ data: plansData, error: plansError }, { data: tasksData, error: tasksError }] = await Promise.all([
      adminClient.from('plans').select('id, year'),
      adminClient.from('coordination_tasks').select('id, time_month, due_date, created_at, plan_id'),
    ])

    if (plansError) {
      return NextResponse.json({ error: plansError.message }, { status: 500 })
    }
    if (tasksError) {
      return NextResponse.json({ error: tasksError.message }, { status: 500 })
    }

    const planYearById = new Map<string, number>()
    for (const p of (plansData ?? []) as { id: string; year: number }[]) {
      planYearById.set(p.id, p.year)
    }

    // Group task counts by (year, month)
    const monthBuckets = new Map<string, { year: number; month: number; count: number }>()
    for (const task of (tasksData ?? []) as TaskSummaryRow[]) {
      const ym = resolveTaskYearMonth(task, planYearById)
      if (!ym) continue
      const key = `${ym.year}-${String(ym.month).padStart(2, '0')}`
      const existing = monthBuckets.get(key)
      if (existing) {
        existing.count += 1
      } else {
        monthBuckets.set(key, { year: ym.year, month: ym.month, count: 1 })
      }
    }

    const months = Array.from(monthBuckets.values()).sort((a, b) =>
      a.year !== b.year ? b.year - a.year : b.month - a.month
    )

    // Try loading import_batches (graceful fallback if migration not yet applied)
    let batchesSupported = true
    let batches: (ImportBatch & { current_task_count: number })[] = []

    const { data: batchRows, error: batchErr } = await adminClient
      .from('import_batches')
      .select('*')
      .order('created_at', { ascending: false })

    if (batchErr) {
      if (isMissingSchemaError(batchErr)) {
        batchesSupported = false
      } else {
        return NextResponse.json({ error: batchErr.message }, { status: 500 })
      }
    } else {
      const { data: batchTaskRows, error: btErr } = await adminClient
        .from('coordination_tasks')
        .select('import_batch_id')
        .not('import_batch_id', 'is', null)

      if (btErr && isMissingSchemaError(btErr)) {
        batchesSupported = false
      } else {
        const countByBatch = new Map<string, number>()
        for (const r of (batchTaskRows ?? []) as { import_batch_id: string | null }[]) {
          if (!r.import_batch_id) continue
          countByBatch.set(r.import_batch_id, (countByBatch.get(r.import_batch_id) ?? 0) + 1)
        }
        batches = ((batchRows ?? []) as ImportBatch[]).map((b) => ({
          ...b,
          current_task_count: countByBatch.get(b.id) ?? 0,
        }))
      }
    }

    return NextResponse.json({
      months,
      batches,
      batchesSupported,
    })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin()
  if ('error' in auth) return auth.error

  try {
    const body = (await req.json()) as CleanupRequestBody
    if (!body || (body.scope !== 'month' && body.scope !== 'batch')) {
      return NextResponse.json({ error: 'Phạm vi xóa không hợp lệ.' }, { status: 400 })
    }
    if (body.mode !== 'preview' && body.mode !== 'export' && body.mode !== 'delete') {
      return NextResponse.json({ error: 'Chế độ thao tác không hợp lệ.' }, { status: 400 })
    }

    const adminClient = getServiceClient()
    const { ids, titles, error: matchError } = await loadMatchedTaskIds(adminClient, body)
    if (matchError) {
      return NextResponse.json({ error: matchError }, { status: 400 })
    }

    if (body.mode === 'preview') {
      let notificationCount = 0
      let historyCount = 0

      for (const chunk of chunkArray(ids)) {
        const [{ count: nCount }, { count: hCount }] = await Promise.all([
          adminClient.from('notifications').select('id', { count: 'exact', head: true }).in('task_id', chunk),
          adminClient.from('task_history').select('id', { count: 'exact', head: true }).in('task_id', chunk),
        ])
        notificationCount += nCount ?? 0
        historyCount += hCount ?? 0
      }

      return NextResponse.json({
        taskCount: ids.length,
        notificationCount,
        historyCount,
        sampleTitles: titles,
      })
    }

    if (body.mode === 'export') {
      const exportedTasks: unknown[] = []
      for (const chunk of chunkArray(ids)) {
        const { data, error } = await adminClient
          .from('coordination_tasks')
          .select(`
            *,
            execute_department:departments!coordination_tasks_execute_department_id_fkey(*),
            request_department:departments!coordination_tasks_request_department_id_fkey(*),
            assignee:profiles!coordination_tasks_assignee_id_fkey(*),
            request_user:profiles!coordination_tasks_request_user_id_fkey(*)
          `)
          .in('id', chunk)

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 })
        }
        if (data) exportedTasks.push(...data)
      }

      return NextResponse.json({ tasks: exportedTasks })
    }

    // mode === 'delete'
    if (body.confirm !== 'XOA') {
      return NextResponse.json({ error: 'Vui lòng nhập chính xác "XOA" để xác nhận xóa dữ liệu.' }, { status: 400 })
    }

    let deletedNotifications = 0
    for (const chunk of chunkArray(ids)) {
      const { count, error: notifErr } = await adminClient
        .from('notifications')
        .delete({ count: 'exact' })
        .in('task_id', chunk)
      if (notifErr) {
        return NextResponse.json({ error: `Lỗi xóa thông báo liên quan: ${notifErr.message}` }, { status: 500 })
      }
      deletedNotifications += count ?? 0
    }

    let deletedTasks = 0
    for (const chunk of chunkArray(ids)) {
      const { count, error: taskErr } = await adminClient
        .from('coordination_tasks')
        .delete({ count: 'exact' })
        .in('id', chunk)
      if (taskErr) {
        return NextResponse.json({ error: `Lỗi xóa công việc: ${taskErr.message}` }, { status: 500 })
      }
      deletedTasks += count ?? 0
    }

    let deletedBatch = false
    if (body.scope === 'batch' && body.batchId) {
      const { error: batchDelErr } = await adminClient
        .from('import_batches')
        .delete()
        .eq('id', body.batchId)
      if (batchDelErr) {
        return NextResponse.json({ error: `Đã xóa công việc nhưng lỗi xóa bản ghi lần upload: ${batchDelErr.message}` }, { status: 500 })
      }
      deletedBatch = true
    }

    return NextResponse.json({
      ok: true,
      deletedTasks,
      deletedNotifications,
      deletedBatch,
    })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
