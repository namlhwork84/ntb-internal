'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'
import type { MktPosition } from '@/types/database'
import { BookOpen, ChevronDown, ChevronUp, Target, PackageCheck, TrendingUp } from 'lucide-react'

interface PositionGuide {
  key: MktPosition
  title: string
  badgeColor: string
  scope: string[]
  deliverables: string[]
  kpis: string
}

const POSITION_GUIDES: PositionGuide[] = [
  {
    key: 'cmo',
    title: 'CMO (Giám đốc Marketing)',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    scope: [
      'Quản trị dự án ra mắt sản phẩm, phê duyệt kế hoạch cấp bộ phận & trình BGĐ.',
      'Rà soát pháp lý, luật quảng cáo & hồ sơ xin giấy xác nhận nội dung QC (phối hợp TP R&D).',
      'Duyệt định vị, bộ thông điệp, key visual, chính sách kích hoạt ra mắt/Tết & ngân sách.',
      'Tổ chức đào tạo TDV/DSM, kick-off bán hàng & theo dõi tiến độ toàn phòng hàng tuần.',
    ],
    deliverables: [
      'Kế hoạch & báo cáo tiến độ tuần/tháng được duyệt',
      'Hồ sơ pháp lý & giấy phép QC đúng hạn trước chạy chiến dịch',
      'Chính sách ra mắt & ngân sách được TGĐ phê duyệt',
    ],
    kpis: 'Tiến độ dự án đúng hạn, Tổng HS KPI toàn phòng, tỷ lệ TDV đạt đào tạo, ngân sách/doanh số (ETC & OTC).',
  },
  {
    key: 'bm',
    title: 'BM (Brand Manager — Quản lý nhãn hàng)',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    scope: [
      'Nghiên cứu nền tảng: bệnh học, khách hàng mục tiêu, kênh bán & đối thủ cạnh tranh.',
      'Đề xuất định vị, thông điệp truyền thông, gói liệu trình & chính sách kích hoạt (OTC/ETC).',
      'Bàn giao đầu vào cho Thiết kế (concept KV, brief ấn phẩm sự kiện) & R&D (pháp lý).',
      'Setup kênh online (fanpage, landing, gian hàng), tổ chức sự kiện & báo cáo sell-in/sell-out/tồn điểm bán.',
    ],
    deliverables: [
      'Bộ phân tích thị trường, đối thủ & sản phẩm',
      'Brief key visual, thư mời, ấn phẩm sự kiện đúng hạn bàn giao',
      'Báo cáo sell-in / sell-out / tồn kho hàng tuần & sau sự kiện',
    ],
    kpis: 'Độ phủ điểm bán & doanh số nhãn hàng (tách OTC/ETC), tỷ lệ tái mua, đúng hạn bàn giao chéo.',
  },
  {
    key: 'thiet_ke',
    title: 'Thiết kế (Designer)',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    scope: [
      'Thiết kế bao bì, nhãn sản phẩm mới, catalogue, tờ rơi, biển bảng & POSM theo brief BM/CMO.',
      'Thiết kế ấn phẩm sự kiện (backdrop, standee, thư mời, slide kick-off) & poster hồ sơ QC.',
      'Chỉnh sửa theo góp ý định vị/pháp lý và bàn giao file in ấn/file gốc đúng deadline.',
      'Cập nhật đầy đủ Link kết quả (Google Drive/Canva/Figma) ngay khi hoàn thành.',
    ],
    deliverables: [
      'Market/ấn phẩm được phê duyệt đúng hạn',
      'File final đạt chuẩn in ấn & lưu trữ đủ Link kết quả',
    ],
    kpis: 'Tỷ lệ hoàn thành đúng hạn, số lượng đầu việc hoàn tất có Link kết quả, Tổng HS CV đạt.',
  },
]

interface MktRoleGuideProps {
  highlightPosition?: MktPosition | 'all'
}

export function MktRoleGuide({ highlightPosition = 'all' }: MktRoleGuideProps) {
  const [expanded, setExpanded] = useState(false)

  const guides =
    highlightPosition !== 'all' && POSITION_GUIDES.some((g) => g.key === highlightPosition)
      ? POSITION_GUIDES.filter((g) => g.key === highlightPosition)
      : POSITION_GUIDES

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#1B3270]" />
          <span className="text-xs font-semibold text-gray-900">
            Mô tả công việc &amp; KPI theo từng vị trí phòng MKT
          </span>
          <span className="text-[11px] text-gray-400">
            ({guides.map((g) => g.title.split(' ')[0]).join(' · ')})
          </span>
        </div>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-gray-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-gray-400" />
        )}
      </button>

      {expanded && (
        <div className={cn('border-t border-gray-100 p-4 grid gap-3', guides.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-3')}>
          {guides.map((g) => (
            <div key={g.key} className="rounded-lg border border-gray-100 bg-gray-50/60 p-3.5 space-y-2.5">
              <div>
                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold', g.badgeColor)}>
                  {g.title}
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-gray-700 flex items-center gap-1">
                  <Target className="h-3 w-3 text-[#1B3270]" />
                  Nhiệm vụ chính
                </p>
                <ul className="list-disc list-inside text-[11px] text-gray-600 space-y-0.5 leading-relaxed">
                  {g.scope.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-gray-700 flex items-center gap-1">
                  <PackageCheck className="h-3 w-3 text-green-600" />
                  Đầu ra bàn giao
                </p>
                <ul className="list-disc list-inside text-[11px] text-gray-600 space-y-0.5 leading-relaxed">
                  {g.deliverables.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-1.5 border-t border-gray-200/70">
                <p className="text-[11px] text-gray-700 flex items-start gap-1">
                  <TrendingUp className="h-3 w-3 text-amber-600 mt-0.5 flex-shrink-0" />
                  <span><strong>KPI trọng tâm:</strong> {g.kpis}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
