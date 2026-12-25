'use client'

import { useState, useEffect, useCallback } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { exportTasksToExcel } from '@/lib/export-excel'
import type { CoordinationTaskWithRelations, ImportBatch } from '@/types/database'
import {
  Trash2,
  Download,
  RefreshCw,
  AlertTriangle,
  Calendar,
  Upload,
  Loader2,
  CheckCircle2,
} from 'lucide-react'

interface MonthBucket {
  year: number
  month: number
  count: number
}

interface BatchItem extends ImportBatch {
  current_task_count: number
}

type DeleteTarget =
  | { scope: 'month'; year: number; month: number; label: string }
  | { scope: 'batch'; batchId: string; label: string; fileName: string | null }

interface PreviewData {
  taskCount: number
  notificationCount: number
  historyCount: number
  sampleTitles: string[]
}

export function DataCleanupPanel() {
  const [months, setMonths] = useState<MonthBucket[]>([])
  const [batches, setBatches] = useState<BatchItem[]>([])
  const [batchesSupported, setBatchesSupported] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Modal state
  const [target, setTarget] = useState<DeleteTarget | null>(null)
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [confirmText, setConfirmText] = useState('')
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const loadOverview = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/data-cleanup', { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Không tải được dữ liệu thống kê.')
        return
      }
      setMonths(data.months ?? [])
      setBatches(data.batches ?? [])
      setBatchesSupported(data.batchesSupported !== false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  async function openConfirmModal(nextTarget: DeleteTarget) {
    setTarget(nextTarget)
    setPreview(null)
    setPreviewError(null)
    setConfirmText('')
    setSuccessMsg(null)
    setPreviewLoading(true)

    try {
      const payload =
        nextTarget.scope === 'month'
          ? { mode: 'preview', scope: 'month', year: nextTarget.year, month: nextTarget.month }
          : { mode: 'preview', scope: 'batch', batchId: nextTarget.batchId }

      const res = await fetch('/api/admin/data-cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setPreviewError(data.error ?? 'Không xem trước được dữ liệu cần xóa.')
        return
      }
      setPreview(data as PreviewData)
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setPreviewLoading(false)
    }
  }

  function closeModal() {
    if (deleting || exporting) return
    setTarget(null)
    setPreview(null)
    setPreviewError(null)
    setConfirmText('')
  }

  async function handleExportBackup() {
    if (!target) return
    setExporting(true)
    setPreviewError(null)
    try {
      const payload =
        target.scope === 'month'
          ? { mode: 'export', scope: 'month', year: target.year, month: target.month }
          : { mode: 'export', scope: 'batch', batchId: target.batchId }

      const res = await fetch('/api/admin/data-cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setPreviewError(data.error ?? 'Không xuất được file sao lưu.')
        return
      }

      const slug =
        target.scope === 'month'
          ? `backup-thang-${target.month}-${target.year}`
          : `backup-dot-upload-${target.batchId.slice(0, 8)}`

      await exportTasksToExcel((data.tasks ?? []) as CoordinationTaskWithRelations[], slug)
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : 'Lỗi khi xuất file Excel sao lưu.')
    } finally {
      setExporting(false)
    }
  }

  async function handleConfirmDelete() {
    if (!target || confirmText !== 'XOA') return
    setDeleting(true)
    setPreviewError(null)
    try {
      const payload =
        target.scope === 'month'
          ? {
              mode: 'delete',
              scope: 'month',
              year: target.year,
              month: target.month,
              confirm: confirmText,
            }
          : {
              mode: 'delete',
              scope: 'batch',
              batchId: target.batchId,
              confirm: confirmText,
            }

      const res = await fetch('/api/admin/data-cleanup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setPreviewError(data.error ?? 'Xóa dữ liệu thất bại.')
        return
      }

      setSuccessMsg(
        `Đã xóa ${data.deletedTasks ?? 0} công việc và ${data.deletedNotifications ?? 0} thông báo liên quan (${target.label}).`
      )
      setTarget(null)
      setPreview(null)
      setConfirmText('')
      await loadOverview()
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : 'Lỗi kết nối máy chủ.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="bg-white rounded-xl border border-red-100 p-5 space-y-4">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-red-600" />
            Quản lý &amp; xóa dữ liệu cũ
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Chỉ quản trị viên mới thấy mục này. Dữ liệu đã xóa sẽ mất vĩnh viễn (kèm thông báo &amp; lịch sử cập nhật liên quan); kế hoạch tháng vẫn được giữ nguyên.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadOverview} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
          Tải lại
        </Button>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-700 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <Tabs defaultValue="month" className="w-full">
        <TabsList>
          <TabsTrigger value="month" className="gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            Xóa theo tháng ({months.length})
          </TabsTrigger>
          <TabsTrigger value="batch" className="gap-1.5">
            <Upload className="h-3.5 w-3.5" />
            Xóa theo lần upload ({batches.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="month" className="mt-4">
          {loading ? (
            <div className="py-8 text-center text-sm text-gray-400">Đang tải danh sách tháng...</div>
          ) : months.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400 rounded-lg border border-dashed border-gray-200">
              Hiện chưa có công việc nào trong hệ thống.
            </div>
          ) : (
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Tháng / Năm</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-[160px]">Số công việc</th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold text-gray-500 w-[160px]">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => {
                    const label = `Tháng ${String(m.month).padStart(2, '0')}/${m.year}`
                    return (
                      <tr key={`${m.year}-${m.month}`} className="border-b border-gray-50 last:border-0">
                        <td className="px-4 py-3 font-medium text-gray-900">{label}</td>
                        <td className="px-4 py-3 text-gray-600">{m.count} công việc</td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                            onClick={() => openConfirmModal({ scope: 'month', year: m.year, month: m.month, label })}
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                            Xem &amp; xóa
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="batch" className="mt-4">
          {!batchesSupported ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800 space-y-1">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                Chưa bật theo dõi theo lần upload trong cơ sở dữ liệu
              </p>
              <p>
                Anh hãy chạy file{' '}
                <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">
                  supabase/migrations/20261225_add_import_batches.sql
                </code>{' '}
                1 lần trong SQL Editor của Supabase để kích hoạt tính năng này. Tab <strong>Xóa theo tháng</strong> vẫn dùng được bình thường ngay lúc này.
              </p>
            </div>
          ) : loading ? (
            <div className="py-8 text-center text-sm text-gray-400">Đang tải lịch sử upload...</div>
          ) : batches.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-400 rounded-lg border border-dashed border-gray-200">
              Chưa có lần upload nào được ghi nhận. Các đợt nhập mới từ script hoặc web sẽ hiện tại đây.
            </div>
          ) : (
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500">Đợt upload / Tên file</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-[120px]">Kỳ</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-[140px]">Ngày nhập</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold text-gray-500 w-[130px]">Còn lại / Nhập</th>
                    <th className="px-4 py-2.5 text-right text-xs font-semibold text-gray-500 w-[150px]">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => (
                    <tr key={b.id} className="border-b border-gray-50 last:border-0">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{b.label}</p>
                        {b.file_name && <p className="text-xs text-gray-500 truncate max-w-xs">{b.file_name}</p>}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {b.time_month && b.time_year ? `T${String(b.time_month).padStart(2, '0')}/${b.time_year}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-600 text-xs">
                        {new Date(b.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-4 py-3 text-gray-700 text-xs font-medium">
                        {b.current_task_count} / {b.row_count} việc
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                          onClick={() =>
                            openConfirmModal({
                              scope: 'batch',
                              batchId: b.id,
                              label: b.label,
                              fileName: b.file_name,
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                          Xem &amp; xóa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ── Confirmation Dialog ── */}
      <Dialog open={!!target} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5" />
              Xác nhận xóa dữ liệu
            </DialogTitle>
            <DialogDescription>
              Phạm vi xóa: <strong className="text-gray-900">{target?.label}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {previewLoading ? (
              <div className="flex items-center justify-center py-6 text-sm text-gray-500 gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang kiểm tra số lượng dữ liệu bị ảnh hưởng...
              </div>
            ) : preview ? (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-red-50 border border-red-100 p-2.5">
                    <p className="text-lg font-bold text-red-700">{preview.taskCount}</p>
                    <p className="text-[11px] text-red-600">Công việc</p>
                  </div>
                  <div className="rounded-lg bg-amber-50 border border-amber-100 p-2.5">
                    <p className="text-lg font-bold text-amber-700">{preview.notificationCount}</p>
                    <p className="text-[11px] text-amber-600">Thông báo</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-2.5">
                    <p className="text-lg font-bold text-gray-700">{preview.historyCount}</p>
                    <p className="text-[11px] text-gray-600">Lịch sử</p>
                  </div>
                </div>

                {preview.sampleTitles.length > 0 && (
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-gray-500">Một số công việc sẽ bị xóa:</p>
                    <ul className="list-disc list-inside text-xs text-gray-700 space-y-0.5">
                      {preview.sampleTitles.map((t, i) => (
                        <li key={i} className="truncate">
                          {t}
                        </li>
                      ))}
                    </ul>
                    {preview.taskCount > preview.sampleTitles.length && (
                      <p className="text-[11px] text-gray-400">
                        ...và {preview.taskCount - preview.sampleTitles.length} công việc khác.
                      </p>
                    )}
                  </div>
                )}

                {preview.taskCount > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={handleExportBackup}
                    disabled={exporting || deleting}
                  >
                    {exporting ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Tải file Excel sao lưu trước khi xóa
                  </Button>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="confirm-delete-input" className="text-xs text-gray-700">
                    Nhập chính xác <strong className="text-red-600">XOA</strong> để mở khóa nút xóa vĩnh viễn:
                  </Label>
                  <Input
                    id="confirm-delete-input"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder="XOA"
                    disabled={deleting}
                  />
                </div>
              </>
            ) : null}

            {previewError && (
              <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {previewError}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeModal} disabled={deleting || exporting}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={deleting || exporting || previewLoading || confirmText !== 'XOA'}
            >
              {deleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Đang xóa...
                </>
              ) : (
                'Xóa vĩnh viễn'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
