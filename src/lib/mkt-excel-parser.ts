import ExcelJS from 'exceljs'
import type { MktChannel, MktPosition, MktStatus } from '@/types/database'

export interface ParsedMktTask {
  position: MktPosition
  owner_label: string | null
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
}

export interface ParsedMktResult {
  sheetName: string
  detectedFormat: 'cmo' | 'bm' | 'thiet_ke' | 'generic'
  tasks: ParsedMktTask[]
  totalHsCv: number
  totalScore: number
  warnings: string[]
}

function getCellRawText(cell: ExcelJS.Cell | undefined): string {
  const v = cell?.value
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'object') {
    if ('richText' in v && Array.isArray(v.richText)) {
      return v.richText.map((x) => x.text).join('').replace(/\s+/g, ' ').trim()
    }
    if ('result' in v && v.result !== undefined && v.result !== null) {
      if (v.result instanceof Date) return v.result.toISOString().slice(0, 10)
      return String(v.result).replace(/\s+/g, ' ').trim()
    }
    if ('text' in v && typeof v.text === 'string') {
      return v.text.replace(/\s+/g, ' ').trim()
    }
    if ('hyperlink' in v && typeof v.hyperlink === 'string') {
      return v.hyperlink.trim()
    }
    return ''
  }
  return String(v).replace(/\s+/g, ' ').trim()
}

function getCellLink(cell: ExcelJS.Cell | undefined): string {
  const v = cell?.value
  if (!v) return ''
  if (typeof v === 'object' && 'hyperlink' in v && typeof v.hyperlink === 'string') {
    return v.hyperlink.trim()
  }
  return getCellRawText(cell)
}

function parseNumber(text: string): number | null {
  if (!text) return null
  const normalized = text.replace(',', '.').trim()
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

function parseDateValue(cell: ExcelJS.Cell | undefined, defaultYear: number): { date: string | null; note: string | null } {
  const v = cell?.value
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return { date: v.toISOString().slice(0, 10), note: null }
  }
  if (v && typeof v === 'object' && 'result' in v && v.result instanceof Date && !Number.isNaN(v.result.getTime())) {
    return { date: v.result.toISOString().slice(0, 10), note: null }
  }
  const text = getCellRawText(cell)
  if (!text) return { date: null, note: null }

  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return { date: text.slice(0, 10), note: null }
  }

  // DD/MM/YYYY
  const dmy = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (dmy) {
    return {
      date: `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`,
      note: text !== dmy[0] ? text : null,
    }
  }

  // DD/MM
  const dm = text.match(/(\d{1,2})\/(\d{1,2})/)
  if (dm) {
    return {
      date: `${defaultYear}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`,
      note: text !== dm[0] ? text : null,
    }
  }

  // Non-date note such as "Theo kế hoạch", "Chờ chốt"
  return { date: null, note: text }
}

function mapStatus(rawLabel: string, rawScore: number | null): { status: MktStatus; statusLabel: string; statusScore: number } {
  const lower = rawLabel.toLowerCase().trim()
  if (lower.includes('hoàn thành') && !lower.includes('chưa')) {
    return {
      status: 'hoan_thanh',
      statusLabel: rawLabel || 'Sự vụ: Hoàn thành',
      statusScore: rawScore !== null ? rawScore : 1,
    }
  }
  if (lower.includes('đang triển khai') || lower.includes('đang làm') || lower.includes('in progress')) {
    return {
      status: 'dang_trien_khai',
      statusLabel: rawLabel || 'Sự vụ: Đang triển khai',
      statusScore: rawScore !== null ? rawScore : 0.3,
    }
  }
  if (lower.includes('quá hạn')) {
    return {
      status: 'qua_han',
      statusLabel: rawLabel || 'Sự vụ: Quá hạn',
      statusScore: rawScore !== null ? rawScore : 0,
    }
  }
  if (lower.includes('tạm dừng') || lower.includes('hoãn')) {
    return {
      status: 'tam_dung',
      statusLabel: rawLabel || 'Sự vụ: Tạm dừng',
      statusScore: rawScore !== null ? rawScore : 0,
    }
  }
  return {
    status: 'chua_trien_khai',
    statusLabel: rawLabel || 'Sự vụ: Chưa triển khai',
    statusScore: rawScore !== null ? rawScore : 0,
  }
}

function mapUrgencyScore(label: string, num: number | null): number {
  if (num !== null && num > 0) return num
  const l = label.toLowerCase()
  if (l.includes('mức 1') || l.includes('rất gấp')) return 3
  if (l.includes('mức 2')) return 2
  if (l.includes('mức 3')) return 1
  return 2
}

function mapImportanceScore(label: string, num: number | null): number {
  if (num !== null && num > 0) return num
  const l = label.toLowerCase()
  if (l.includes('tối quan trọng')) return 5
  if (l.includes('quan trọng')) return 3
  if (l.includes('bình thường')) return 1
  return 3
}

function mapWorkloadScore(label: string, num: number | null): number {
  if (num !== null && num > 0) return num
  const l = label.toLowerCase()
  if (l.includes('rất lớn')) return 3
  if (l.includes('lớn')) return 2
  if (l.includes('trung bình')) return 1
  if (l.includes('nhỏ')) return 0.5
  return 1
}

function detectBrand(text: string, fallbackBrand: string | null): string | null {
  if (fallbackBrand) return fallbackBrand
  const l = text.toLowerCase()
  if (l.includes('ginkbrain') || l.includes('sủi bổ não')) return 'GinkBrain'
  if (l.includes('gadacal')) return 'Gadacal'
  return null
}

function detectChannel(text: string): MktChannel {
  const l = text.toLowerCase()
  const hasOtc = /\botc\b|nhà thuốc|chuỗi/.test(l)
  const hasEtc = /\betc\b|bệnh viện|đấu thầu/.test(l)
  if (hasOtc && !hasEtc) return 'otc'
  if (hasEtc && !hasOtc) return 'etc'
  return 'chung'
}

export async function listMktExcelSheets(buffer: ArrayBuffer | Buffer): Promise<string[]> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer as unknown as ArrayBuffer)
  return wb.worksheets.map((s) => s.name)
}

export async function parseMktExcel(
  buffer: ArrayBuffer | Buffer,
  options: {
    sheetName?: string
    position: MktPosition
    timeYear: number
    timeMonth: number
    defaultBrand?: string
  }
): Promise<ParsedMktResult> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buffer as unknown as ArrayBuffer)

  const sheet =
    (options.sheetName ? wb.getWorksheet(options.sheetName) : undefined) ?? wb.worksheets[0]

  if (!sheet) {
    throw new Error('Không tìm thấy sheet nào trong file Excel.')
  }

  const warnings: string[] = []
  const maxScanRow = Math.min(sheet.rowCount, 20)
  const maxScanCol = Math.min(sheet.columnCount, 30)

  // Locate header row containing STT and Mục tiêu / Công việc
  let headerRowNum = -1
  let titleCol = 2
  let criteriaCol = 3
  let ownerCol = 4
  let startDateCol = -1
  let dueDateCol = 5
  let urgencyLabelCol = -1
  let urgencyScoreCol = -1
  let importanceLabelCol = -1
  let importanceScoreCol = -1
  let workloadLabelCol = -1
  let workloadScoreCol = -1
  let statusLabelCol = -1
  let statusScoreCol = -1
  let evalCol = -1
  let linkCol = -1
  let notesCol = -1
  const weekCols: { col: number; label: string }[] = []

  for (let r = 1; r <= maxScanRow; r++) {
    const row = sheet.getRow(r)
    const c1 = getCellRawText(row.getCell(1)).toLowerCase()
    const c2 = getCellRawText(row.getCell(2)).toLowerCase()
    if (c1 === 'stt' && (c2.includes('mục tiêu') || c2.includes('công việc') || c2.includes('nhiệm vụ'))) {
      headerRowNum = r
      break
    }
  }

  if (headerRowNum === -1) {
    throw new Error(
      `Không tìm thấy dòng tiêu đề chuẩn (STT | Mục tiêu / Công việc) trong sheet "${sheet.name}".`
    )
  }

  // Detect column layout by checking header row and 2 rows above it
  const headerTopRow = Math.max(1, headerRowNum - 2)
  for (let c = 1; c <= maxScanCol; c++) {
    const sub = getCellRawText(sheet.getRow(headerRowNum).getCell(c)).toLowerCase()
    const mid = getCellRawText(sheet.getRow(Math.max(headerTopRow, headerRowNum - 1)).getCell(c)).toLowerCase()
    const top = getCellRawText(sheet.getRow(headerTopRow).getCell(c)).toLowerCase()
    const combined = `${top} ${mid} ${sub}`

    if (c === 2 && (sub.includes('mục tiêu') || sub.includes('công việc'))) titleCol = c
    if (sub.includes('tiêu chí')) criteriaCol = c
    if (sub.includes('người thực hiện')) ownerCol = c
    if (sub.includes('bắt đầu') || mid.includes('bắt đầu')) startDateCol = c
    if (sub.includes('deadline') || sub.includes('kết thúc')) dueDateCol = c

    // Week columns: T1..T5 or date like 07/12, 14/12
    const isWeekCode = /^t[1-6]$/.test(sub) || /^tuần\s*\d/.test(sub)
    const isWeekDate = /^\d{2}\/\d{2}$/.test(sub)
    if (isWeekCode || isWeekDate) {
      weekCols.push({ col: c, label: getCellRawText(sheet.getRow(headerRowNum).getCell(c)) })
    }

    // Scoring columns
    if (mid.includes('gấp') || top.includes('gấp')) {
      if (sub.includes('xếp hạng') && urgencyLabelCol === -1) urgencyLabelCol = c
      if ((sub === 'hs' || sub.includes('hệ số')) && urgencyScoreCol === -1) urgencyScoreCol = c
    } else if (mid.includes('quan trọng') || top.includes('quan trọng')) {
      if (sub.includes('xếp hạng') && importanceLabelCol === -1) importanceLabelCol = c
      if ((sub === 'hs' || sub.includes('hệ số')) && importanceScoreCol === -1) importanceScoreCol = c
    } else if (mid.includes('khối lượng') || top.includes('khối lượng')) {
      if (sub.includes('xếp hạng') && workloadLabelCol === -1) workloadLabelCol = c
      if ((sub === 'hs' || sub.includes('hệ số')) && workloadScoreCol === -1) workloadScoreCol = c
    }

    if (sub.includes('trạng thái')) statusLabelCol = c
    if (sub === 'hs' && statusLabelCol !== -1 && c === statusLabelCol + 1) statusScoreCol = c
    if (combined.includes('đánh giá') && evalCol === -1) evalCol = c
    if (combined.includes('link kết quả') && linkCol === -1) linkCol = c
    if (combined.includes('ghi chú') && notesCol === -1) notesCol = c
  }

  // Detect format for UI badge
  const detectedFormat: ParsedMktResult['detectedFormat'] =
    startDateCol !== -1
      ? 'bm'
      : options.position === 'cmo'
        ? 'cmo'
        : options.position === 'thiet_ke'
          ? 'thiet_ke'
          : 'generic'

  const tasks: ParsedMktTask[] = []
  let currentProject: string | null = null
  let currentGroup: string | null = null

  // Skip optional column-letter helper row (a | b | c | d | ...)
  let startRow = headerRowNum + 1
  if (startRow <= sheet.rowCount) {
    const a1 = getCellRawText(sheet.getRow(startRow).getCell(1)).toLowerCase()
    const a2 = getCellRawText(sheet.getRow(startRow).getCell(2)).toLowerCase()
    if ((a1 === 'a' || a1 === 'stt') && (a2 === 'b' || a2 === 'mục tiêu' || a2 === 'công việc')) {
      startRow += 1
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(getCellRawText(sheet.getRow(startRow).getCell(7)))) {
      // BM sheet has an extra hidden/helper date row right below header
      startRow += 1
    }
  }

  const maxRow = Math.min(sheet.rowCount, 300)
  for (let r = startRow; r <= maxRow; r++) {
    const row = sheet.getRow(r)
    const c1 = getCellRawText(row.getCell(1))
    const title = getCellRawText(row.getCell(titleCol))

    if (!c1 && !title) continue

    // Roman numeral project headers (I, II, III...)
    if (/^[IVX]+$/i.test(c1) && title) {
      currentProject = title
      currentGroup = null
      continue
    }

    // Priority / Task group headers
    const lowerC1 = c1.toLowerCase()
    const lowerTitle = title.toLowerCase()
    if (
      lowerC1.startsWith('ưu tiên') ||
      lowerC1.startsWith('nhiệm vụ') ||
      lowerTitle.startsWith('nhóm nhiệm vụ')
    ) {
      currentGroup = title ? (c1 && !lowerTitle.startsWith('nhóm') ? `${c1} — ${title}` : title) : c1
      continue
    }

    // Skip summary/total rows
    if (
      lowerTitle.includes('tổng cộng') ||
      lowerTitle.includes('tổng hệ số') ||
      lowerC1.includes('tổng') ||
      title === 'Mục tiêu' ||
      c1 === 'STT'
    ) {
      continue
    }

    // Only parse actual task rows (numeric STT or non-empty title with owner/deadline)
    if (!/^\d+$/.test(c1)) {
      if (!title || title.length < 3) continue
      const maybeOwner = getCellRawText(row.getCell(ownerCol))
      if (!maybeOwner) {
        // Likely a section header row
        currentGroup = title
        continue
      }
    }

    if (!title) continue

    const criteria = getCellRawText(row.getCell(criteriaCol)) || null
    const ownerLabel = getCellRawText(row.getCell(ownerCol)) || null
    const startParsed = startDateCol !== -1 ? parseDateValue(row.getCell(startDateCol), options.timeYear) : { date: null, note: null }
    const dueParsed = parseDateValue(row.getCell(dueDateCol), options.timeYear)

    const weekMarks: Record<string, string> = {}
    for (const wc of weekCols) {
      const mark = getCellRawText(row.getCell(wc.col))
      if (mark && (mark.toLowerCase() === 'x' || mark.toLowerCase() === 'v')) {
        weekMarks[wc.label] = mark.toLowerCase()
      }
    }

    const urgencyLabel = urgencyLabelCol !== -1 ? getCellRawText(row.getCell(urgencyLabelCol)) || null : null
    const urgencyNum = urgencyScoreCol !== -1 ? parseNumber(getCellRawText(row.getCell(urgencyScoreCol))) : null
    const urgencyScore = mapUrgencyScore(urgencyLabel ?? '', urgencyNum)

    const importanceLabel = importanceLabelCol !== -1 ? getCellRawText(row.getCell(importanceLabelCol)) || null : null
    const importanceNum = importanceScoreCol !== -1 ? parseNumber(getCellRawText(row.getCell(importanceScoreCol))) : null
    const importanceScore = mapImportanceScore(importanceLabel ?? '', importanceNum)

    const workloadLabel = workloadLabelCol !== -1 ? getCellRawText(row.getCell(workloadLabelCol)) || null : null
    const workloadNum = workloadScoreCol !== -1 ? parseNumber(getCellRawText(row.getCell(workloadScoreCol))) : null
    const workloadScore = mapWorkloadScore(workloadLabel ?? '', workloadNum)

    const hsCv = Math.round(urgencyScore * importanceScore * workloadScore * 100) / 100

    const rawStatusLabel = statusLabelCol !== -1 ? getCellRawText(row.getCell(statusLabelCol)) : ''
    const rawStatusScore = statusScoreCol !== -1 ? parseNumber(getCellRawText(row.getCell(statusScoreCol))) : null
    const { status, statusLabel, statusScore } = mapStatus(rawStatusLabel, rawStatusScore)

    const totalScore = Math.round(hsCv * statusScore * 100) / 100

    const evaluation = evalCol !== -1 ? getCellRawText(row.getCell(evalCol)) || null : null
    const resultUrlRaw = linkCol !== -1 ? getCellLink(row.getCell(linkCol)) : ''
    const resultUrl = resultUrlRaw && resultUrlRaw !== '-' ? resultUrlRaw : null
    const notes = notesCol !== -1 ? getCellRawText(row.getCell(notesCol)) || null : null

    const combinedText = `${currentProject ?? ''} ${currentGroup ?? ''} ${title} ${criteria ?? ''}`
    const brand = detectBrand(combinedText, options.defaultBrand?.trim() || null)
    const channel = detectChannel(combinedText)

    tasks.push({
      position: options.position,
      owner_label: ownerLabel,
      project_group: currentProject,
      task_group: currentGroup,
      brand,
      channel,
      title,
      success_criteria: criteria,
      start_date: startParsed.date,
      due_date: dueParsed.date,
      due_note: dueParsed.note,
      time_year: options.timeYear,
      time_month: options.timeMonth,
      week_marks: weekMarks,
      urgency_label: urgencyLabel,
      urgency_score: urgencyScore,
      importance_label: importanceLabel,
      importance_score: importanceScore,
      workload_label: workloadLabel,
      workload_score: workloadScore,
      hs_cv: hsCv,
      status,
      status_label: statusLabel,
      status_score: statusScore,
      total_score: totalScore,
      evaluation,
      result_url: resultUrl,
      notes,
    })
  }

  if (tasks.length === 0) {
    warnings.push(`Không tìm thấy dòng công việc hợp lệ nào trong sheet "${sheet.name}".`)
  }

  const totalHsCv = Math.round(tasks.reduce((sum, t) => sum + t.hs_cv, 0) * 100) / 100
  const totalScore = Math.round(tasks.reduce((sum, t) => sum + t.total_score, 0) * 100) / 100

  return {
    sheetName: sheet.name,
    detectedFormat,
    tasks,
    totalHsCv,
    totalScore,
    warnings,
  }
}
