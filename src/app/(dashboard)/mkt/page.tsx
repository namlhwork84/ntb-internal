'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { Header } from '@/components/layout/Header'
import { createClient } from '@/lib/supabase/client'
import { cn, formatDate } from '@/lib/utils'
import {
  MKT_CHANNEL_CONFIG,
  MKT_POSITION_CONFIG,
  MKT_STATUS_CONFIG,
} from '@/types/database'
import type { MktChannel, MktPosition, MktStatus, MktTask, Profile } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MktImportDialog } from '@/components/mkt/MktImportDialog'
import { MktTaskModal } from '@/components/mkt/MktTaskModal'
import { MktRoleGuide } from '@/components/mkt/MktRoleGuide'
import { exportMktTasksToExcel } from '@/lib/export-mkt-excel'
import {
  Plus,
  Upload,
  Download,
  Search,
  ArrowRightCircle,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Target,
  Award,
  Link2Off,
  Loader2,
} from 'lucide-react'

const POSITION_TABS: { key: MktPosition | 'all'; label: string }[] = [
  { key: 'all', label: 'Tất cả vị trí' },
  { key: 'cmo', label: 'CMO' },
  { key: 'bm', label: 'BM' },
  { key: 'thiet_ke', label: 'Thiết kế' },
  { key: 'content', label: 'Content' },
  { key: 'digital', label: 'Digital' },
]

export default function MktPage() {
  const supabase = createClient()
  const [tasks, setTasks] = useState<MktTask[]>([])
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [schemaMissing, setSchemaMissing] = useState(false)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Filters
  const [selectedYear, setSelectedYear] = useState(2026)
  const [selectedMonth, setSelectedMonth] = useState(12)
  const [activePosition, setActivePosition] = useState<MktPosition | 'all'>('all')
  const [channelFilter, setChannelFilter] = useState<MktChannel | 'all'>('all')
  const [brandFilter, setBrandFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<MktStatus | 'all'>('all')
  const [search, setSearch] = useState('')

  // Modals
  const [importOpen, setImportOpen] = useState(false)
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<MktTask | null>(null)
  const [carryingOver, setCarryingOver] = useState(false)

  const canDelete =
    currentProfile?.role === 'admin' ||
    currentProfile?.role === 'bdi' ||
    currentProfile?.role === 'truong_phong'

  const canEdit = currentProfile?.role !== 'viewer'

  const canViewAllPositions =
    !currentProfile ||
    currentProfile.role === 'admin' ||
    currentProfile.role === 'bdi' ||
    currentProfile.mkt_position === 'cmo' ||
    !currentProfile.mkt_position

  const assignedPosition: MktPosition | null =
    !canViewAllPositions && currentProfile?.mkt_position
      ? currentProfile.mkt_position
      : null

  const loadData = useCallback(async () => {
    setLoading(true)
    setSchemaMissing(false)

    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      if (prof) {
        const typedProf = prof as Profile
        setCurrentProfile(typedProf)
        const isGlobal =
          typedProf.role === 'admin' ||
          typedProf.role === 'bdi' ||
          typedProf.mkt_position === 'cmo' ||
          !typedProf.mkt_position
        if (!isGlobal && typedProf.mkt_position) {
          setActivePosition(typedProf.mkt_position)
        }
      }
    }

    const { data, error } = await supabase
      .from('mkt_tasks')
      .select('*')
      .eq('time_year', selectedYear)
      .eq('time_month', selectedMonth)
      .order('position')
      .order('task_group', { nullsFirst: false })
      .order('created_at')

    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205' || error.message.toLowerCase().includes('mkt_tasks')) {
        setSchemaMissing(true)
      } else {
        setNotice({ type: 'error', text: error.message })
      }
      setTasks([])
    } else {
      setTasks((data ?? []) as MktTask[])
    }
    setLoading(false)
  }, [selectedYear, selectedMonth])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Available brands for filter dropdown
  const availableBrands = useMemo(() => {
    const set = new Set<string>()
    for (const t of tasks) {
      if (t.brand) set.add(t.brand)
    }
    return Array.from(set).sort()
  }, [tasks])

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (activePosition !== 'all' && t.position !== activePosition) return false
      if (channelFilter !== 'all' && t.channel !== channelFilter) return false
      if (brandFilter !== 'all' && (t.brand ?? '') !== brandFilter) return false
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        const haystack = `${t.title} ${t.owner_label ?? ''} ${t.task_group ?? ''} ${t.brand ?? ''} ${t.success_criteria ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [tasks, activePosition, channelFilter, brandFilter, statusFilter, search])

  // KPI calculations matching Excel formula
  const kpis = useMemo(() => {
    const total = filteredTasks.length
    const completed = filteredTasks.filter((t) => t.status === 'hoan_thanh').length
    const inProgress = filteredTasks.filter((t) => t.status === 'dang_trien_khai').length
    const overdue = filteredTasks.filter((t) => t.status === 'qua_han').length
    const totalHsCv = Math.round(filteredTasks.reduce((s, t) => s + Number(t.hs_cv ?? 0), 0) * 100) / 100
    const totalScore = Math.round(filteredTasks.reduce((s, t) => s + Number(t.total_score ?? 0), 0) * 100) / 100
    const kpiPct = totalHsCv > 0 ? Math.round((totalScore / totalHsCv) * 100) : 0
    const missingLink = filteredTasks.filter((t) => t.status === 'hoan_thanh' && !t.result_url).length
    return { total, completed, inProgress, overdue, totalHsCv, totalScore, kpiPct, missingLink }
  }, [filteredTasks])

  // Group rows by position -> task_group
  const groupedTasks = useMemo(() => {
    const map = new Map<string, MktTask[]>()
    for (const t of filteredTasks) {
      const posLabel = activePosition === 'all' ? `[${MKT_POSITION_CONFIG[t.position]?.shortLabel ?? t.position}] ` : ''
      const groupName = `${posLabel}${t.task_group ?? 'Công việc chung'}`
      const existing = map.get(groupName)
      if (existing) existing.push(t)
      else map.set(groupName, [t])
    }
    return Array.from(map.entries())
  }, [filteredTasks, activePosition])

  // Count per position tab (for current month)
  const countByPos = useMemo(() => {
    const counts: Record<string, number> = { all: tasks.length }
    for (const t of tasks) {
      counts[t.position] = (counts[t.position] ?? 0) + 1
    }
    return counts
  }, [tasks])

  async function handleQuickStatusChange(task: MktTask, nextStatus: MktStatus) {
    const nextScore = MKT_STATUS_CONFIG[nextStatus].defaultScore
    const nextLabel = MKT_STATUS_CONFIG[nextStatus].excelLabel

    const { error } = await (supabase.from('mkt_tasks') as unknown as {
      update: (v: Record<string, unknown>) => { eq: (k: string, val: string) => Promise<{ error: { message: string } | null }> }
    })
      .update({
        status: nextStatus,
        status_label: nextLabel,
        status_score: nextScore,
      })
      .eq('id', task.id)

    if (error) {
      setNotice({ type: 'error', text: `Lỗi cập nhật trạng thái: ${error.message}` })
      return
    }

    setTasks((prev) =>
      prev.map((item) =>
        item.id === task.id
          ? {
              ...item,
              status: nextStatus,
              status_label: nextLabel,
              status_score: nextScore,
              total_score: Math.round(Number(item.hs_cv) * nextScore * 100) / 100,
            }
          : item
      )
    )
  }

  async function handleSaveTask(payload: Record<string, unknown>, taskId?: string) {
    if (taskId) {
      const { error } = await (supabase.from('mkt_tasks') as unknown as {
        update: (v: Record<string, unknown>) => { eq: (k: string, val: string) => Promise<{ error: { message: string } | null }> }
      })
        .update(payload)
        .eq('id', taskId)
      if (error) throw new Error(error.message)
      setNotice({ type: 'success', text: 'Đã cập nhật công việc MKT.' })
    } else {
      const { error } = await (supabase.from('mkt_tasks') as unknown as {
        insert: (v: Record<string, unknown>) => Promise<{ error: { message: string } | null }>
      }).insert({
        ...payload,
        created_by: currentProfile?.id ?? null,
      })
      if (error) throw new Error(error.message)
      setNotice({ type: 'success', text: 'Đã thêm công việc MKT mới.' })
    }
    await loadData()
  }

  async function handleDeleteTask(taskId: string) {
    const { error } = await supabase.from('mkt_tasks').delete().eq('id', taskId)
    if (error) throw new Error(error.message)
    setNotice({ type: 'success', text: 'Đã xóa công việc MKT.' })
    await loadData()
  }

  async function handleCarryOver() {
    const nextMonth = selectedMonth === 12 ? 1 : selectedMonth + 1
    const nextYear = selectedMonth === 12 ? selectedYear + 1 : selectedYear
    const ok = window.confirm(
      `Chuyển toàn bộ công việc CHƯA HOÀN THÀNH của T${selectedMonth}/${selectedYear} sang T${nextMonth}/${nextYear}?`
    )
    if (!ok) return

    setCarryingOver(true)
    setNotice(null)
    try {
      const res = await fetch('/api/mkt/carry-over', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromYear: selectedYear,
          fromMonth: selectedMonth,
          toYear: nextYear,
          toMonth: nextMonth,
          position: activePosition,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setNotice({ type: 'error', text: data.error ?? 'Chuyển tháng thất bại.' })
        return
      }
      setNotice({
        type: 'success',
        text: data.copiedCount > 0
          ? `Đã chuyển ${data.copiedCount} công việc chưa hoàn thành sang T${nextMonth}/${nextYear}.`
          : (data.message ?? 'Không có công việc nào cần chuyển.'),
      })
    } catch (e) {
      setNotice({ type: 'error', text: e instanceof Error ? e.message : 'Lỗi kết nối.' })
    } finally {
      setCarryingOver(false)
    }
  }

  const defaultModalPos: MktPosition = activePosition === 'all' ? 'thiet_ke' : activePosition

  return (
    <div className="flex flex-col h-full">
      <Header title="Quản trị công việc phòng MKT" />

      <div className="flex-1 overflow-auto p-6 space-y-5">
        {schemaMissing && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800 space-y-1">
            <p className="font-semibold flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Cần chạy cập nhật cơ sở dữ liệu cho module MKT
            </p>
            <p className="text-xs">
              Mở Supabase SQL Editor và chạy file{' '}
              <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">
                supabase/migrations/20261225_add_mkt_tasks.sql
              </code>{' '}
              1 lần duy nhất để kích hoạt bảng <code>mkt_tasks</code>.
            </p>
          </div>
        )}

        {notice && (
          <div
            className={cn(
              'rounded-lg border px-4 py-2.5 text-xs flex items-center justify-between',
              notice.type === 'success'
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-red-50 border-red-200 text-red-700'
            )}
          >
            <span>{notice.text}</span>
            <button onClick={() => setNotice(null)} className="text-[11px] underline ml-4">
              Đóng
            </button>
          </div>
        )}

        {/* ── KPI Strip ── */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <KpiCard icon={<Target className="h-4 w-4" />} label="Tổng đầu việc" value={String(kpis.total)} color="navy" />
          <KpiCard icon={<CheckCircle2 className="h-4 w-4" />} label="Hoàn thành" value={`${kpis.completed} (${kpis.total > 0 ? Math.round((kpis.completed / kpis.total) * 100) : 0}%)`} color="green" />
          <KpiCard icon={<Clock className="h-4 w-4" />} label="Đang TK / Quá hạn" value={`${kpis.inProgress} / ${kpis.overdue}`} color="amber" />
          <KpiCard icon={<Award className="h-4 w-4" />} label="Tổng HS CV KH" value={String(kpis.totalHsCv)} color="blue" />
          <KpiCard icon={<Award className="h-4 w-4" />} label="TỔNG HỆ SỐ đạt" value={`${kpis.totalScore} (${kpis.kpiPct}%)`} color="green" />
          <KpiCard icon={<Link2Off className="h-4 w-4" />} label="Xong thiếu Link KQ" value={String(kpis.missingLink)} color={kpis.missingLink > 0 ? 'red' : 'gray'} />
        </div>

        {/* ── Role guide (collapsible) ── */}
        <MktRoleGuide highlightPosition={assignedPosition ?? activePosition} />

        {/* ── Position Tabs + Actions ── */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {assignedPosition ? (
            <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-gray-200">
              <span className="text-xs text-gray-500">Không gian làm việc:</span>
              <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-semibold', MKT_POSITION_CONFIG[assignedPosition].color)}>
                {MKT_POSITION_CONFIG[assignedPosition].label}
              </span>
              <span className="text-[11px] text-gray-400">({countByPos[assignedPosition] ?? 0} việc)</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-gray-200 flex-wrap">
              {POSITION_TABS.map((tab) => {
                const active = activePosition === tab.key
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActivePosition(tab.key)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors',
                      active
                        ? 'bg-[#1B3270] text-white'
                        : 'text-gray-600 hover:bg-gray-100'
                    )}
                  >
                    {tab.label}
                    <span className={cn('ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full', active ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500')}>
                      {countByPos[tab.key] ?? 0}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportMktTasksToExcel(filteredTasks, `ke-hoach-mkt-T${selectedMonth}-${selectedYear}`)}
              disabled={filteredTasks.length === 0}
            >
              <Download className="h-4 w-4 mr-1.5" />
              Xuất Excel
            </Button>
            {canEdit && (
              <>
                <Button variant="outline" size="sm" onClick={handleCarryOver} disabled={carryingOver || tasks.length === 0}>
                  {carryingOver ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ArrowRightCircle className="h-4 w-4 mr-1.5" />}
                  Chuyển sang T{selectedMonth === 12 ? 1 : selectedMonth + 1}
                </Button>
                <Button variant="outline" size="sm" className="border-green-200 text-green-700 hover:bg-green-50" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 mr-1.5" />
                  Upload Excel
                </Button>
                <Button size="sm" className="bg-[#1B3270] hover:bg-blue-900 text-white" onClick={() => { setEditingTask(null); setTaskModalOpen(true) }}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Thêm việc
                </Button>
              </>
            )}
          </div>
        </div>

        {/* ── Filter Bar ── */}
        <div className="bg-white rounded-xl border border-gray-100 p-3 flex items-center gap-2.5 flex-wrap">
          <Select value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
            <SelectTrigger className="w-[120px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <SelectItem key={m} value={String(m)}>Tháng {m}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
            <SelectTrigger className="w-[95px] h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[2025, 2026, 2027, 2028].map((y) => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              className="pl-8 h-9"
              placeholder="Tìm mục tiêu, người phụ trách..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select value={brandFilter} onValueChange={setBrandFilter}>
            <SelectTrigger className="w-[140px] h-9">
              <SelectValue placeholder="Nhãn hàng" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi nhãn hàng</SelectItem>
              {availableBrands.map((b) => (
                <SelectItem key={b} value={b}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={channelFilter} onValueChange={(v) => setChannelFilter(v as MktChannel | 'all')}>
            <SelectTrigger className="w-[120px] h-9">
              <SelectValue placeholder="Kênh" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Mọi kênh</SelectItem>
              <SelectItem value="etc">ETC</SelectItem>
              <SelectItem value="otc">OTC</SelectItem>
              <SelectItem value="chung">Chung</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as MktStatus | 'all')}>
            <SelectTrigger className="w-[155px] h-9">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              {(Object.entries(MKT_STATUS_CONFIG) as [MktStatus, { label: string }][]).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* ── Task Table ── */}
        <div className="rounded-xl border border-gray-200 bg-white overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-sm text-gray-400 gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang tải kế hoạch MKT...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm text-gray-500">
                Chưa có công việc MKT nào trong Tháng {selectedMonth}/{selectedYear}.
              </p>
              {canEdit && !schemaMissing && (
                <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4 mr-1.5" />
                  Upload file Excel kế hoạch đầu tiên
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-sm min-w-[980px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500">
                  <th className="px-3 py-2.5 text-left w-[34%]">Mục tiêu / Tiêu chí cần đạt</th>
                  <th className="px-3 py-2.5 text-left w-[12%]">Phụ trách</th>
                  <th className="px-3 py-2.5 text-left w-[13%]">Thời gian / Tuần</th>
                  <th className="px-2 py-2.5 text-center w-[7%]">HS CV</th>
                  <th className="px-2 py-2.5 text-left w-[16%]">Trạng thái</th>
                  <th className="px-2 py-2.5 text-center w-[8%]">Tổng HS</th>
                  <th className="px-2 py-2.5 text-center w-[10%]">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {groupedTasks.map(([groupName, groupItems]) => {
                  const groupHsCv = Math.round(groupItems.reduce((s, x) => s + Number(x.hs_cv ?? 0), 0) * 100) / 100
                  const groupTot = Math.round(groupItems.reduce((s, x) => s + Number(x.total_score ?? 0), 0) * 100) / 100
                  return (
                    <GroupBlock
                      key={groupName}
                      groupName={groupName}
                      items={groupItems}
                      groupHsCv={groupHsCv}
                      groupTot={groupTot}
                      canEdit={canEdit}
                      onStatusChange={handleQuickStatusChange}
                      onRowClick={(t) => { setEditingTask(t); setTaskModalOpen(true) }}
                    />
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <MktImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        defaultYear={selectedYear}
        defaultMonth={selectedMonth}
        defaultPosition={defaultModalPos}
        onImported={({ insertedCount, position, year, month }) => {
          setNotice({
            type: 'success',
            text: `Đã nhập thành công ${insertedCount} công việc (${MKT_POSITION_CONFIG[position].shortLabel}) vào T${month}/${year}.`,
          })
          setSelectedYear(year)
          setSelectedMonth(month)
          setActivePosition(position)
          loadData()
        }}
      />

      <MktTaskModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        task={editingTask}
        defaultYear={selectedYear}
        defaultMonth={selectedMonth}
        defaultPosition={defaultModalPos}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        canDelete={canDelete}
      />
    </div>
  )
}

function GroupBlock({
  groupName,
  items,
  groupHsCv,
  groupTot,
  canEdit,
  onStatusChange,
  onRowClick,
}: {
  groupName: string
  items: MktTask[]
  groupHsCv: number
  groupTot: number
  canEdit: boolean
  onStatusChange: (task: MktTask, status: MktStatus) => void
  onRowClick: (task: MktTask) => void
}) {
  return (
    <>
      <tr className="bg-slate-50 border-y border-gray-200">
        <td colSpan={3} className="px-3 py-2 text-xs font-semibold text-[#1B3270]">
          {groupName} <span className="text-gray-400 font-normal">({items.length} việc)</span>
        </td>
        <td className="px-2 py-2 text-center text-xs font-bold text-[#1B3270]">{groupHsCv}</td>
        <td className="px-2 py-2 text-[11px] text-gray-400">Tổng nhóm</td>
        <td className="px-2 py-2 text-center text-xs font-bold text-green-700">{groupTot}</td>
        <td />
      </tr>
      {items.map((t) => {
        const ch = MKT_CHANNEL_CONFIG[t.channel]
        const st = MKT_STATUS_CONFIG[t.status]
        const weekEntries = Object.entries(t.week_marks ?? {})
        return (
          <tr
            key={t.id}
            className="border-b border-gray-100 hover:bg-blue-50/30 transition-colors align-top"
          >
            <td className="px-3 py-2.5 cursor-pointer" onClick={() => onRowClick(t)}>
              <p className="font-medium text-gray-900 text-[13px] leading-snug">{t.title}</p>
              {t.success_criteria && (
                <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">{t.success_criteria}</p>
              )}
              <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                {t.brand && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                    {t.brand}
                  </span>
                )}
                <span className={cn('text-[10px] font-medium px-1.5 py-0.5 rounded border', ch.color)}>
                  {ch.label}
                </span>
              </div>
            </td>
            <td className="px-3 py-2.5 text-xs text-gray-700 cursor-pointer" onClick={() => onRowClick(t)}>
              {t.owner_label ?? '—'}
            </td>
            <td className="px-3 py-2.5 text-xs text-gray-600 cursor-pointer" onClick={() => onRowClick(t)}>
              <div>
                {t.start_date ? `${formatDate(t.start_date)} → ` : ''}
                {t.due_date ? formatDate(t.due_date) : (t.due_note ?? '—')}
              </div>
              {weekEntries.length > 0 && (
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {weekEntries.map(([wk, mark]) => (
                    <span
                      key={wk}
                      className={cn(
                        'text-[10px] px-1 py-0.5 rounded font-medium',
                        mark === 'v' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                      )}
                      title={mark === 'v' ? 'Tuần đến hạn' : 'Đang triển khai'}
                    >
                      {wk}
                    </span>
                  ))}
                </div>
              )}
            </td>
            <td className="px-2 py-2.5 text-center font-semibold text-[#1B3270] text-xs cursor-pointer" onClick={() => onRowClick(t)}>
              <div>{t.hs_cv}</div>
              <div className="text-[10px] text-gray-400 font-normal">
                {t.urgency_score}×{t.importance_score}×{t.workload_score}
              </div>
            </td>
            <td className="px-2 py-2.5">
              {canEdit ? (
                <Select value={t.status} onValueChange={(v) => onStatusChange(t, v as MktStatus)}>
                  <SelectTrigger className={cn('h-7 text-[11px] font-medium border', st.color)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(MKT_STATUS_CONFIG) as [MktStatus, { label: string }][]).map(([k, v]) => (
                      <SelectItem key={k} value={k} className="text-xs">{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className={cn('inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium', st.color)}>
                  {st.label}
                </span>
              )}
              <div className="text-[10px] text-gray-400 mt-1">HS TT: {t.status_score}</div>
            </td>
            <td className="px-2 py-2.5 text-center font-bold text-green-700 text-xs cursor-pointer" onClick={() => onRowClick(t)}>
              {t.total_score}
            </td>
            <td className="px-2 py-2.5 text-center">
              {t.result_url ? (
                <a
                  href={t.result_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Mở
                </a>
              ) : (
                <span className="text-[11px] text-gray-300">—</span>
              )}
            </td>
          </tr>
        )
      })}
    </>
  )
}

const KPI_COLORS = {
  navy: 'bg-indigo-50 text-[#1B3270]',
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-green-50 text-green-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  gray: 'bg-gray-50 text-gray-500',
}

function KpiCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode
  label: string
  value: string
  color: keyof typeof KPI_COLORS
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-3 flex items-center gap-2.5">
      <div className={cn('h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0', KPI_COLORS[color])}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] text-gray-400 leading-tight truncate">{label}</p>
        <p className="text-sm font-bold text-gray-900 leading-tight mt-0.5">{value}</p>
      </div>
    </div>
  )
}
