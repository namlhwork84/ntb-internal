'use client'

import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  MKT_CHANNEL_CONFIG,
  MKT_IMPORTANCE_OPTIONS,
  MKT_POSITION_CONFIG,
  MKT_STATUS_CONFIG,
  MKT_URGENCY_OPTIONS,
  MKT_WORKLOAD_OPTIONS,
} from '@/types/database'
import type { MktChannel, MktPosition, MktStatus, MktTask } from '@/types/database'
import { Trash2, Loader2 } from 'lucide-react'

interface MktTaskModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  task: MktTask | null
  defaultYear: number
  defaultMonth: number
  defaultPosition: MktPosition
  onSave: (payload: Record<string, unknown>, taskId?: string) => Promise<void>
  onDelete?: (taskId: string) => Promise<void>
  canDelete: boolean
}

export function MktTaskModal({
  open,
  onOpenChange,
  task,
  defaultYear,
  defaultMonth,
  defaultPosition,
  onSave,
  onDelete,
  canDelete,
}: MktTaskModalProps) {
  const [position, setPosition] = useState<MktPosition>(defaultPosition)
  const [ownerLabel, setOwnerLabel] = useState('')
  const [taskGroup, setTaskGroup] = useState('')
  const [brand, setBrand] = useState('')
  const [channel, setChannel] = useState<MktChannel>('chung')
  const [title, setTitle] = useState('')
  const [successCriteria, setSuccessCriteria] = useState('')
  const [startDate, setStartDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [dueNote, setDueNote] = useState('')
  const [timeYear, setTimeYear] = useState(defaultYear)
  const [timeMonth, setTimeMonth] = useState(defaultMonth)
  const [urgencyScore, setUrgencyScore] = useState(2)
  const [importanceScore, setImportanceScore] = useState(3)
  const [workloadScore, setWorkloadScore] = useState(1)
  const [status, setStatus] = useState<MktStatus>('chua_trien_khai')
  const [statusScore, setStatusScore] = useState(0)
  const [evaluation, setEvaluation] = useState('')
  const [resultUrl, setResultUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (task) {
      setPosition(task.position)
      setOwnerLabel(task.owner_label ?? '')
      setTaskGroup(task.task_group ?? '')
      setBrand(task.brand ?? '')
      setChannel(task.channel)
      setTitle(task.title)
      setSuccessCriteria(task.success_criteria ?? '')
      setStartDate(task.start_date ?? '')
      setDueDate(task.due_date ?? '')
      setDueNote(task.due_note ?? '')
      setTimeYear(task.time_year)
      setTimeMonth(task.time_month)
      setUrgencyScore(Number(task.urgency_score))
      setImportanceScore(Number(task.importance_score))
      setWorkloadScore(Number(task.workload_score))
      setStatus(task.status)
      setStatusScore(Number(task.status_score))
      setEvaluation(task.evaluation ?? '')
      setResultUrl(task.result_url ?? '')
      setNotes(task.notes ?? '')
    } else {
      setPosition(defaultPosition)
      setOwnerLabel('')
      setTaskGroup('')
      setBrand('')
      setChannel('chung')
      setTitle('')
      setSuccessCriteria('')
      setStartDate('')
      setDueDate('')
      setDueNote('')
      setTimeYear(defaultYear)
      setTimeMonth(defaultMonth)
      setUrgencyScore(2)
      setImportanceScore(3)
      setWorkloadScore(1)
      setStatus('chua_trien_khai')
      setStatusScore(0)
      setEvaluation('')
      setResultUrl('')
      setNotes('')
    }
  }, [open, task, defaultYear, defaultMonth, defaultPosition])

  const hsCv = Math.round(urgencyScore * importanceScore * workloadScore * 100) / 100
  const totalScore = Math.round(hsCv * statusScore * 100) / 100

  function handleStatusChange(next: MktStatus) {
    setStatus(next)
    setStatusScore(MKT_STATUS_CONFIG[next].defaultScore)
  }

  async function handleSubmit() {
    if (!title.trim()) {
      setError('Vui lòng nhập tên công việc / mục tiêu.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const urgOpt = MKT_URGENCY_OPTIONS.find((o) => o.score === urgencyScore)
      const impOpt = MKT_IMPORTANCE_OPTIONS.find((o) => o.score === importanceScore)
      const wrkOpt = MKT_WORKLOAD_OPTIONS.find((o) => o.score === workloadScore)

      await onSave(
        {
          position,
          owner_label: ownerLabel.trim() || null,
          task_group: taskGroup.trim() || null,
          brand: brand.trim() || null,
          channel,
          title: title.trim(),
          success_criteria: successCriteria.trim() || null,
          start_date: startDate || null,
          due_date: dueDate || null,
          due_note: dueNote.trim() || null,
          time_year: timeYear,
          time_month: timeMonth,
          urgency_label: urgOpt?.label ?? null,
          urgency_score: urgencyScore,
          importance_label: impOpt?.label ?? null,
          importance_score: importanceScore,
          workload_label: wrkOpt?.label ?? null,
          workload_score: workloadScore,
          status,
          status_label: MKT_STATUS_CONFIG[status].excelLabel,
          status_score: statusScore,
          evaluation: evaluation.trim() || null,
          result_url: resultUrl.trim() || null,
          notes: notes.trim() || null,
        },
        task?.id
      )
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi lưu công việc.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!task || !onDelete) return
    setDeleting(true)
    try {
      await onDelete(task.id)
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi xóa công việc.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && !deleting && onOpenChange(o)}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task ? 'Cập nhật công việc MKT' : 'Thêm công việc MKT mới'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label>Vị trí</Label>
              <Select value={position} onValueChange={(v) => setPosition(v as MktPosition)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.entries(MKT_POSITION_CONFIG) as [MktPosition, { label: string }][]).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Người thực hiện</Label>
              <Input className="mt-1" placeholder="BM (Huệ) / Thiết kế..." value={ownerLabel} onChange={(e) => setOwnerLabel(e.target.value)} />
            </div>
            <div>
              <Label>Nhãn hàng</Label>
              <Input className="mt-1" placeholder="GinkBrain / Gadacal" value={brand} onChange={(e) => setBrand(e.target.value)} />
            </div>
            <div>
              <Label>Kênh mục tiêu</Label>
              <Select value={channel} onValueChange={(v) => setChannel(v as MktChannel)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.entries(MKT_CHANNEL_CONFIG) as [MktChannel, { label: string }][]).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>Nhóm nhiệm vụ / Mức ưu tiên</Label>
            <Input className="mt-1" placeholder="Ưu tiên 1 — Nghiên cứu nền tảng" value={taskGroup} onChange={(e) => setTaskGroup(e.target.value)} />
          </div>

          <div>
            <Label>Mục tiêu / Tên công việc *</Label>
            <Textarea className="mt-1" rows={2} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div>
            <Label>Tiêu chí cần đạt</Label>
            <Textarea className="mt-1" rows={2} value={successCriteria} onChange={(e) => setSuccessCriteria(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <Label>Tháng</Label>
              <Select value={String(timeMonth)} onValueChange={(v) => setTimeMonth(Number(v))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>Tháng {m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Năm</Label>
              <Select value={String(timeYear)} onValueChange={(v) => setTimeYear(Number(v))}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2025, 2026, 2027, 2028].map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Ngày bắt đầu</Label>
              <Input type="date" className="mt-1" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <Label>Deadline</Label>
              <Input type="date" className="mt-1" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          {/* ── Scoring block (matches Excel formula) ── */}
          <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#1B3270]">
                Xếp hạng &amp; tính Hệ số KPI (theo chuẩn Excel NTB)
              </p>
              <div className="text-xs flex items-center gap-3">
                <span>HS CV: <strong className="text-[#1B3270]">{hsCv}</strong></span>
                <span>TỔNG HỆ SỐ: <strong className="text-green-700">{totalScore}</strong></span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              <div>
                <Label className="text-[11px]">Gấp</Label>
                <Select value={String(urgencyScore)} onValueChange={(v) => setUrgencyScore(Number(v))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MKT_URGENCY_OPTIONS.map((o) => (
                      <SelectItem key={o.score} value={String(o.score)}>{o.label} ({o.score})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Quan trọng</Label>
                <Select value={String(importanceScore)} onValueChange={(v) => setImportanceScore(Number(v))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MKT_IMPORTANCE_OPTIONS.map((o) => (
                      <SelectItem key={o.score} value={String(o.score)}>{o.label} ({o.score})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Khối lượng</Label>
                <Select value={String(workloadScore)} onValueChange={(v) => setWorkloadScore(Number(v))}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MKT_WORKLOAD_OPTIONS.map((o) => (
                      <SelectItem key={o.score} value={String(o.score)}>{o.label} ({o.score})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">Trạng thái</Label>
                <Select value={status} onValueChange={(v) => handleStatusChange(v as MktStatus)}>
                  <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.entries(MKT_STATUS_CONFIG) as [MktStatus, { label: string }][]).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[11px]">HS trạng thái</Label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="1.5"
                  className="mt-1 h-8 text-xs"
                  value={statusScore}
                  onChange={(e) => setStatusScore(Number(e.target.value) || 0)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label>Link kết quả (Drive / Canva / Figma...)</Label>
              <Input className="mt-1" placeholder="https://..." value={resultUrl} onChange={(e) => setResultUrl(e.target.value)} />
            </div>
            <div>
              <Label>Ghi chú deadline (nếu chưa có ngày cụ thể)</Label>
              <Input className="mt-1" placeholder="Theo kế hoạch / Chờ chốt..." value={dueNote} onChange={(e) => setDueNote(e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Đánh giá (mặt đạt được, chưa đạt được)</Label>
            <Textarea className="mt-1" rows={2} value={evaluation} onChange={(e) => setEvaluation(e.target.value)} />
          </div>

          <div>
            <Label>Ghi chú bổ sung</Label>
            <Textarea className="mt-1" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          {error && (
            <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="flex items-center justify-between gap-2">
          <div>
            {task && canDelete && onDelete && (
              <Button type="button" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={handleDelete} disabled={deleting || saving}>
                {deleting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1.5" />}
                Xóa
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving || deleting}>Hủy</Button>
            <Button onClick={handleSubmit} disabled={saving || deleting} className="bg-[#1B3270] hover:bg-blue-900 text-white">
              {saving ? 'Đang lưu...' : task ? 'Lưu thay đổi' : 'Tạo công việc'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
