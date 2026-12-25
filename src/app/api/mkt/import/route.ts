import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { listMktExcelSheets, parseMktExcel } from '@/lib/mkt-excel-parser'
import type { MktPosition } from '@/types/database'

const VALID_POSITIONS: MktPosition[] = ['cmo', 'bm', 'thiet_ke', 'content', 'digital', 'khac']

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
    return NextResponse.json({ error: 'Tài khoản chỉ xem không có quyền import dữ liệu.' }, { status: 403 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get('file')
    const mode = String(formData.get('mode') ?? 'preview')

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Vui lòng chọn file Excel (.xlsx).' }, { status: 400 })
    }

    const buffer = await file.arrayBuffer()

    if (mode === 'sheets') {
      const sheets = await listMktExcelSheets(buffer)
      return NextResponse.json({ sheets, fileName: file.name })
    }

    const sheetName = String(formData.get('sheetName') ?? '').trim() || undefined
    const positionRaw = String(formData.get('position') ?? 'thiet_ke') as MktPosition
    const position: MktPosition = VALID_POSITIONS.includes(positionRaw) ? positionRaw : 'thiet_ke'
    const timeYear = Number(formData.get('timeYear') ?? new Date().getFullYear())
    const timeMonth = Number(formData.get('timeMonth') ?? new Date().getMonth() + 1)
    const defaultBrand = String(formData.get('brand') ?? '').trim() || undefined

    if (!Number.isInteger(timeYear) || timeYear < 2000 || timeYear > 2100 || !Number.isInteger(timeMonth) || timeMonth < 1 || timeMonth > 12) {
      return NextResponse.json({ error: 'Tháng hoặc năm không hợp lệ.' }, { status: 400 })
    }

    const parsed = await parseMktExcel(buffer, {
      sheetName,
      position,
      timeYear,
      timeMonth,
      defaultBrand,
    })

    if (mode === 'preview') {
      return NextResponse.json({
        fileName: file.name,
        ...parsed,
      })
    }

    if (mode !== 'commit') {
      return NextResponse.json({ error: 'Chế độ không hợp lệ.' }, { status: 400 })
    }

    if (parsed.tasks.length === 0) {
      return NextResponse.json({ error: 'Không có công việc hợp lệ nào để lưu.' }, { status: 400 })
    }

    // Create import_batches record so accidental uploads can be rolled back cleanly
    let batchId: string | null = null
    const posLabels: Record<MktPosition, string> = {
      cmo: 'CMO',
      bm: 'BM',
      thiet_ke: 'Thiết kế',
      content: 'Content',
      digital: 'Digital',
      khac: 'Khác',
    }
    const { data: batchData, error: batchErr } = await (supabase.from('import_batches') as unknown as {
      insert: (v: Record<string, unknown>) => { select: (c: string) => { single: () => Promise<{ data: { id: string } | null; error: { message: string } | null }> } }
    })
      .insert({
        label: `[MKT - ${posLabels[position]}] T${String(timeMonth).padStart(2, '0')}/${timeYear} (${parsed.sheetName})`,
        file_name: file.name,
        source: 'mkt_upload',
        time_year: timeYear,
        time_month: timeMonth,
        row_count: parsed.tasks.length,
        created_by: user.id,
      })
      .select('id')
      .single()

    if (!batchErr && batchData?.id) {
      batchId = batchData.id
    }

    const rowsToInsert = parsed.tasks.map((t) => ({
      position: t.position,
      owner_label: t.owner_label,
      project_group: t.project_group,
      task_group: t.task_group,
      brand: t.brand,
      channel: t.channel,
      title: t.title,
      success_criteria: t.success_criteria,
      start_date: t.start_date,
      due_date: t.due_date,
      due_note: t.due_note,
      time_year: t.time_year,
      time_month: t.time_month,
      week_marks: t.week_marks,
      urgency_label: t.urgency_label,
      urgency_score: t.urgency_score,
      importance_label: t.importance_label,
      importance_score: t.importance_score,
      workload_label: t.workload_label,
      workload_score: t.workload_score,
      status: t.status,
      status_label: t.status_label,
      status_score: t.status_score,
      evaluation: t.evaluation,
      result_url: t.result_url,
      notes: t.notes,
      import_batch_id: batchId,
      created_by: user.id,
    }))

    const { data: inserted, error: insertErr } = await (supabase.from('mkt_tasks') as unknown as {
      insert: (v: Record<string, unknown>[]) => { select: (c: string) => Promise<{ data: { id: string }[] | null; error: { message: string } | null }> }
    })
      .insert(rowsToInsert)
      .select('id')

    if (insertErr) {
      return NextResponse.json(
        { error: `Lỗi lưu dữ liệu MKT: ${insertErr.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      insertedCount: inserted?.length ?? rowsToInsert.length,
      batchId,
      sheetName: parsed.sheetName,
    })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    )
  }
}
