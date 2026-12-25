import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'
import type { Database } from '@/types/database'

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'Thiếu mã kế hoạch.' }, { status: 400 })
  }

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
  if (!['admin', 'bdi', 'truong_phong'].includes(role)) {
    return NextResponse.json(
      { error: 'Chỉ Admin, BĐH hoặc Trưởng phòng mới có quyền xóa kế hoạch.' },
      { status: 403 }
    )
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: 'Thiếu cấu hình máy chủ Supabase.' },
      { status: 500 }
    )
  }

  const adminClient = createServiceClient<Database>(url, serviceKey)

  try {
    // 1. Unlink coordination_tasks pointing to this plan (tasks are preserved, avoids FK block)
    const { error: unlinkErr } = await (adminClient.from('coordination_tasks') as unknown as {
      update: (v: Record<string, unknown>) => {
        eq: (k: string, val: string) => Promise<{ error: { message: string } | null }>
      }
    })
      .update({ plan_id: null })
      .eq('plan_id', id)

    if (unlinkErr) {
      return NextResponse.json(
        { error: `Lỗi gỡ liên kết công việc: ${unlinkErr.message}` },
        { status: 500 }
      )
    }

    // 2. Delete the plan itself
    const { error: deleteErr } = await adminClient
      .from('plans')
      .delete()
      .eq('id', id)

    if (deleteErr) {
      return NextResponse.json(
        { error: `Lỗi xóa kế hoạch: ${deleteErr.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    )
  }
}
