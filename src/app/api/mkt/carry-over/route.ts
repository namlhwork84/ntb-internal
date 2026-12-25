import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import type { MktPosition, MktTask } from '@/types/database'

interface CarryOverBody {
  fromYear: number
  fromMonth: number
  toYear: number
  toMonth: number
  position?: MktPosition | 'all'
}

export async function POST(req: NextRequest) {
  const supabase = await createServerClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'Vui lòng đăng nhập.' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', user.id)
    .single()

  const role = (profile as { role?: string } | null)?.role ?? 'viewer'
  if (role === 'viewer') {
    return NextResponse.json({ error: 'Tài khoản chỉ xem không có quyền thực hiện thao tác này.' }, { status: 403 })
  }

  try {
    const body = (await req.json()) as CarryOverBody
    const { fromYear, fromMonth, toYear, toMonth, position } = body

    if (fromYear === toYear && fromMonth === toMonth) {
      return NextResponse.json({ error: 'Tháng đích phải khác tháng nguồn.' }, { status: 400 })
    }

    let query = supabase
      .from('mkt_tasks')
      .select('*')
      .eq('time_year', fromYear)
      .eq('time_month', fromMonth)
      .neq('status', 'hoan_thanh')

    if (position && position !== 'all') {
      query = query.eq('position', position)
    }

    const { data: sourceTasks, error: fetchErr } = await query
    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 })
    }

    const tasks = (sourceTasks ?? []) as MktTask[]
    if (tasks.length === 0) {
      return NextResponse.json({ ok: true, copiedCount: 0, message: 'Không có công việc chưa hoàn thành nào để chuyển.' })
    }

    const newRows = tasks.map((t) => ({
      position: t.position,
      owner_label: t.owner_label,
      assignee_id: t.assignee_id,
      project_group: t.project_group,
      task_group: t.task_group,
      brand: t.brand,
      channel: t.channel,
      title: t.title,
      success_criteria: t.success_criteria,
      start_date: t.start_date,
      due_date: t.due_date,
      due_note: t.due_note,
      time_year: toYear,
      time_month: toMonth,
      week_marks: {},
      urgency_label: t.urgency_label,
      urgency_score: t.urgency_score,
      importance_label: t.importance_label,
      importance_score: t.importance_score,
      workload_label: t.workload_label,
      workload_score: t.workload_score,
      status: t.status,
      status_label: t.status_label,
      status_score: t.status_score,
      evaluation: null,
      result_url: t.result_url,
      notes: t.notes
        ? `${t.notes}\n[Chuyển từ T${String(fromMonth).padStart(2, '0')}/${fromYear}]`
        : `[Chuyển từ T${String(fromMonth).padStart(2, '0')}/${fromYear}]`,
      created_by: user.id,
    }))

    const { error: insertErr } = await (supabase.from('mkt_tasks') as unknown as {
      insert: (v: Record<string, unknown>[]) => Promise<{ error: { message: string } | null }>
    }).insert(newRows)

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, copiedCount: newRows.length })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
