import ExcelJS from 'exceljs'
import { saveAs } from 'file-saver'
import { MKT_CHANNEL_CONFIG, MKT_POSITION_CONFIG, MKT_STATUS_CONFIG } from '@/types/database'
import type { MktTask } from '@/types/database'
import { formatDate } from '@/lib/utils'

export async function exportMktTasksToExcel(tasks: MktTask[], filename = 'ke-hoach-mkt') {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'NTB Pharma New — Quản trị MKT'
  wb.created = new Date()

  const sheet = wb.addWorksheet('Kế hoạch MKT', {
    pageSetup: { fitToPage: true, fitToWidth: 1, orientation: 'landscape' },
  })

  const columns: { header: string; key: string; width: number }[] = [
    { header: 'STT', key: 'idx', width: 6 },
    { header: 'Vị trí', key: 'position', width: 12 },
    { header: 'Nhóm nhiệm vụ', key: 'task_group', width: 24 },
    { header: 'Nhãn hàng', key: 'brand', width: 14 },
    { header: 'Kênh', key: 'channel', width: 9 },
    { header: 'Mục tiêu / Công việc', key: 'title', width: 42 },
    { header: 'Tiêu chí cần đạt', key: 'criteria', width: 32 },
    { header: 'Người thực hiện', key: 'owner', width: 18 },
    { header: 'Bắt đầu', key: 'start_date', width: 12 },
    { header: 'Deadline', key: 'due_date', width: 14 },
    { header: 'Gấp (HS)', key: 'urgency', width: 10 },
    { header: 'QT (HS)', key: 'importance', width: 10 },
    { header: 'KL (HS)', key: 'workload', width: 10 },
    { header: 'HS CV', key: 'hs_cv', width: 10 },
    { header: 'Trạng thái', key: 'status', width: 20 },
    { header: 'HS TT', key: 'status_score', width: 8 },
    { header: 'TỔNG HỆ SỐ', key: 'total_score', width: 12 },
    { header: 'Đánh giá', key: 'evaluation', width: 26 },
    { header: 'Link kết quả', key: 'result_url', width: 26 },
  ]

  sheet.columns = columns

  const borderThin: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: 'FFDDDDDD' } }
  const allBorders: Partial<ExcelJS.Borders> = {
    top: borderThin,
    bottom: borderThin,
    left: borderThin,
    right: borderThin,
  }

  const headerRow = sheet.getRow(1)
  headerRow.height = 24
  columns.forEach((_, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B3270' } }
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = allBorders
  })

  let totalHsCv = 0
  let totalScore = 0

  tasks.forEach((t, idx) => {
    const hsCv = Number(t.hs_cv ?? t.urgency_score * t.importance_score * t.workload_score)
    const tot = Number(t.total_score ?? hsCv * t.status_score)
    totalHsCv += hsCv
    totalScore += tot

    const row = sheet.addRow({
      idx: idx + 1,
      position: MKT_POSITION_CONFIG[t.position]?.shortLabel ?? t.position,
      task_group: t.task_group ?? '',
      brand: t.brand ?? '',
      channel: MKT_CHANNEL_CONFIG[t.channel]?.label ?? t.channel,
      title: t.title,
      criteria: t.success_criteria ?? '',
      owner: t.owner_label ?? '',
      start_date: t.start_date ? formatDate(t.start_date) : '',
      due_date: t.due_date ? formatDate(t.due_date) : (t.due_note ?? ''),
      urgency: t.urgency_score,
      importance: t.importance_score,
      workload: t.workload_score,
      hs_cv: hsCv,
      status: MKT_STATUS_CONFIG[t.status]?.excelLabel ?? t.status_label,
      status_score: t.status_score,
      total_score: tot,
      evaluation: t.evaluation ?? '',
      result_url: t.result_url ?? '',
    })

    row.height = 20
    row.eachCell((cell, colNumber) => {
      cell.border = allBorders
      cell.font = { size: 9 }
      cell.alignment = {
        vertical: 'middle',
        horizontal: [1, 2, 5, 9, 10, 11, 12, 13, 14, 16, 17].includes(colNumber) ? 'center' : 'left',
        wrapText: [6, 7, 18].includes(colNumber),
      }
    })

    if (t.status === 'hoan_thanh') {
      row.getCell('status').font = { size: 9, color: { argb: 'FF16A34A' }, bold: true }
    } else if (t.status === 'qua_han') {
      row.getCell('status').font = { size: 9, color: { argb: 'FFDC2626' }, bold: true }
    } else if (t.status === 'dang_trien_khai') {
      row.getCell('status').font = { size: 9, color: { argb: 'FFD97706' }, bold: true }
    }
  })

  const sumRow = sheet.addRow({
    title: `TỔNG CỘNG (${tasks.length} đầu việc)`,
    hs_cv: Math.round(totalHsCv * 100) / 100,
    total_score: Math.round(totalScore * 100) / 100,
  })
  sumRow.height = 22
  sumRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
    cell.font = { bold: true, size: 10, color: { argb: 'FF1B3270' } }
    cell.border = allBorders
  })
  sumRow.getCell('hs_cv').alignment = { vertical: 'middle', horizontal: 'center' }
  sumRow.getCell('total_score').alignment = { vertical: 'middle', horizontal: 'center' }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const dateStr = new Date().toISOString().split('T')[0]
  saveAs(blob, `${filename}-${dateStr}.xlsx`)
}
