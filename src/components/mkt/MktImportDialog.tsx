'use client'

import { useState, useRef } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MKT_POSITION_CONFIG } from '@/types/database'
import type { MktPosition } from '@/types/database'
import { Upload, Loader2, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react'

interface PreviewTask {
  title: string
  owner_label: string | null
  task_group: string | null
  due_date: string | null
  due_note: string | null
  hs_cv: number
  status_label: string
  total_score: number
}

interface PreviewResponse {
  fileName: string
  sheetName: string
  detectedFormat: string
  tasks: PreviewTask[]
  totalHsCv: number
  totalScore: number
  warnings: string[]
}

interface MktImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultYear: number
  defaultMonth: number
  defaultPosition: MktPosition
  onImported: (result: { insertedCount: number; position: MktPosition; year: number; month: number }) => void
}

export function MktImportDialog({
  open,
  onOpenChange,
  defaultYear,
  defaultMonth,
  defaultPosition,
  onImported,
}: MktImportDialogProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [sheets, setSheets] = useState<string[]>([])
  const [sheetName, setSheetName] = useState('')
  const [position, setPosition] = useState<MktPosition>(defaultPosition)
  const [year, setYear] = useState(defaultYear)
  const [month, setMonth] = useState(defaultMonth)
  const [brand, setBrand] = useState('')
  const [loadingSheets, setLoadingSheets] = useState(false)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [committing, setCommitting] = useState(false)
  const [preview, setPreview] = useState<PreviewResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  function resetAll() {
    setFile(null)
    setSheets([])
    setSheetName('')
    setPreview(null)
    setError(null)
    setBrand('')
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleClose(nextOpen: boolean) {
    if (committing || loadingPreview || loadingSheets) return
    if (!nextOpen) resetAll()
    onOpenChange(nextOpen)
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0]
    if (!selected) return
    setFile(selected)
    setPreview(null)
    setError(null)
    setLoadingSheets(true)

    // Auto-guess position from filename
    const lower = selected.name.toLowerCase()
    if (lower.includes('cmo')) setPosition('cmo')
    else if (lower.includes('bm')) setPosition('bm')
    else if (lower.includes('thiet') || lower.includes('thiết')) setPosition('thiet_ke')

    try {
      const fd = new FormData()
      fd.append('file', selected)
      fd.append('mode', 'sheets')
      const res = await fetch('/api/mkt/import', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Không đọc được danh sách sheet.')
        return
      }
      const list = (data.sheets ?? []) as string[]
      setSheets(list)
      // Prefer "Tháng 12" or matching month sheet automatically
      const monthMatch = list.find((s) =>
        s.toLowerCase().includes(`tháng ${month}`) || s.toLowerCase().includes(`kh t${month}`)
      )
      setSheetName(monthMatch ?? list[0] ?? '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setLoadingSheets(false)
    }
  }

  async function handlePreview() {
    if (!file) return
    setLoadingPreview(true)
    setPreview(null)
    setError(null)

    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('mode', 'preview')
      fd.append('sheetName', sheetName)
      fd.append('position', position)
      fd.append('timeYear', String(year))
      fd.append('timeMonth', String(month))
      if (brand.trim()) fd.append('brand', brand.trim())

      const res = await fetch('/api/mkt/import', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Không đọc được dữ liệu trong sheet đã chọn.')
        return
      }
      setPreview(data as PreviewResponse)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setLoadingPreview(false)
    }
  }

  async function handleCommit() {
    if (!file || !preview || preview.tasks.length === 0) return
    setCommitting(true)
    setError(null)

    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('mode', 'commit')
      fd.append('sheetName', sheetName)
      fd.append('position', position)
      fd.append('timeYear', String(year))
      fd.append('timeMonth', String(month))
      if (brand.trim()) fd.append('brand', brand.trim())

      const res = await fetch('/api/mkt/import', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Không lưu được dữ liệu vào hệ thống.')
        return
      }

      resetAll()
      onOpenChange(false)
      onImported({
        insertedCount: data.insertedCount ?? preview.tasks.length,
        position,
        year,
        month,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setCommitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-green-600" />
            Upload Excel kế hoạch phòng MKT
          </DialogTitle>
          <DialogDescription>
            Hỗ trợ cả 3 mẫu: <strong>CMO</strong>, <strong>BM (GinkBrain)</strong> và <strong>Thiết kế</strong>. Tự động tính <code className="text-xs bg-gray-100 px-1 rounded">HS CV = Gấp × QT × KL</code>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Chọn file Excel (.xlsx)</Label>
            <Input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="mt-1 cursor-pointer"
            />
          </div>

          {loadingSheets && (
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang đọc danh sách sheet...
            </div>
          )}

          {sheets.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="col-span-2">
                <Label>Chọn sheet cần nhập</Label>
                <Select value={sheetName} onValueChange={(v) => { setSheetName(v); setPreview(null) }}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Chọn sheet" />
                  </SelectTrigger>
                  <SelectContent>
                    {sheets.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Vị trí</Label>
                <Select value={position} onValueChange={(v) => { setPosition(v as MktPosition); setPreview(null) }}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(MKT_POSITION_CONFIG) as [MktPosition, { label: string }][]).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Nhãn hàng (tùy chọn)</Label>
                <Input
                  className="mt-1"
                  placeholder="Tự nhận diện"
                  value={brand}
                  onChange={(e) => { setBrand(e.target.value); setPreview(null) }}
                />
              </div>

              <div>
                <Label>Tháng</Label>
                <Select value={String(month)} onValueChange={(v) => { setMonth(Number(v)); setPreview(null) }}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <SelectItem key={m} value={String(m)}>Tháng {m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Năm</Label>
                <Select value={String(year)} onValueChange={(v) => { setYear(Number(v)); setPreview(null) }}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2025, 2026, 2027, 2028].map((y) => (
                      <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2 flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handlePreview}
                  disabled={loadingPreview || !sheetName}
                >
                  {loadingPreview ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4 mr-1.5" />
                  )}
                  Đọc thử &amp; xem trước
                </Button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {preview && (
            <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-white rounded-md border p-2">
                  <p className="text-lg font-bold text-[#1B3270]">{preview.tasks.length}</p>
                  <p className="text-[11px] text-gray-500">Đầu việc đọc được</p>
                </div>
                <div className="bg-white rounded-md border p-2">
                  <p className="text-lg font-bold text-blue-700">{preview.totalHsCv}</p>
                  <p className="text-[11px] text-gray-500">Tổng HS CV kế hoạch</p>
                </div>
                <div className="bg-white rounded-md border p-2">
                  <p className="text-lg font-bold text-green-700">{preview.totalScore}</p>
                  <p className="text-[11px] text-gray-500">Tổng hệ số đạt được</p>
                </div>
              </div>

              {preview.warnings.length > 0 && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                  {preview.warnings.join(' ')}
                </div>
              )}

              {preview.tasks.length > 0 && (
                <div className="max-h-56 overflow-y-auto rounded border bg-white">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 sticky top-0 border-b">
                      <tr>
                        <th className="px-2 py-1.5 text-left font-semibold text-gray-500">#</th>
                        <th className="px-2 py-1.5 text-left font-semibold text-gray-500">Công việc</th>
                        <th className="px-2 py-1.5 text-left font-semibold text-gray-500">Phụ trách</th>
                        <th className="px-2 py-1.5 text-center font-semibold text-gray-500">HS CV</th>
                        <th className="px-2 py-1.5 text-left font-semibold text-gray-500">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.tasks.slice(0, 30).map((t, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="px-2 py-1.5 text-gray-400">{i + 1}</td>
                          <td className="px-2 py-1.5 text-gray-800 max-w-[260px] truncate">{t.title}</td>
                          <td className="px-2 py-1.5 text-gray-600 whitespace-nowrap">{t.owner_label ?? '—'}</td>
                          <td className="px-2 py-1.5 text-center font-semibold text-[#1B3270]">{t.hs_cv}</td>
                          <td className="px-2 py-1.5 text-gray-600 whitespace-nowrap">{t.status_label}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {preview.tasks.length > 30 && (
                    <p className="text-[11px] text-gray-400 text-center py-1.5">
                      Hiển thị 30 / {preview.tasks.length} dòng đầu tiên.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={committing}>
            Hủy
          </Button>
          <Button
            onClick={handleCommit}
            disabled={!preview || preview.tasks.length === 0 || committing}
            className="bg-[#16A34A] hover:bg-green-700 text-white"
          >
            {committing ? (
              <>
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                Đang lưu...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                Lưu {preview?.tasks.length ?? 0} công việc
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
