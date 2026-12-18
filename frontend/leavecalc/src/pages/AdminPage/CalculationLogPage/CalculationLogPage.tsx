import { useCallback, useEffect, useMemo, useState } from 'react';

/* ==============================
   Types
============================== */

type CalculationLogItem = {
  id: number;
  calculationId: string;
  platform: string | null;
  calculationType: number | null;
  hireDate: string | null;
  referenceDate: string | null;
  fiscalYear: string | null;
  totalLeaveDays: number | null;
  status: 'SUCCESS' | 'FAIL' | string;
  errorMessage: string | null;
  requestJson: string | null;
  responseJson: string | null;
  elapsedMs: number | null;
  createdAt: string;
};

type PageInfo = {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
};

type CalculationLogResponse = {
  status: string;
  message: string;
  data: {
    content: CalculationLogItem[];
    page: PageInfo;
  };
  timestamp: string;
};

type Filters = {
  startDate: string;
  endDate: string;
  status: string;
  calculationType: string;
  platform: string;
};

/* ==============================
   API / Utils
============================== */

// prod(www.lawding.net)에서는 같은 출처의 Nginx Basic Auth 프록시(/v1/admin/)로 호출
const API_BASE = import.meta.env.PROD ? '' : import.meta.env.VITE_API_BASE;
const BASE_URL = `${API_BASE}/v1/admin/calculation-logs`;

const PLATFORM_LABEL: Record<string, string> = {
  web: 'Web',
  ios: 'iOS',
  android: 'Android',
};

const CALCULATION_TYPE_LABEL: Record<number, string> = {
  1: '입사일',
  2: '회계연도',
};

const EMPTY_PAGE_INFO: PageInfo = {
  page: 0,
  size: 20,
  totalElements: 0,
  totalPages: 0,
  hasNext: false,
  hasPrevious: false,
};

const EMPTY_FILTERS: Filters = {
  startDate: '',
  endDate: '',
  status: '',
  calculationType: '',
  platform: '',
};

function formatDateTime(value: string | null) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd} ${hh}:${min}:${ss}`;
}

function formatDays(value: number | null) {
  if (value === null || value === undefined) return '-';
  return Number.isInteger(value) ? `${value}일` : `${value.toFixed(2)}일`;
}

function platformLabel(value: string | null) {
  if (!value) return '-';
  return PLATFORM_LABEL[value.toLowerCase()] ?? value;
}

function calculationTypeLabel(value: number | null) {
  if (value === null || value === undefined) return '-';
  return CALCULATION_TYPE_LABEL[value] ?? `코드 ${value}`;
}

function prettyJson(raw: string | null) {
  if (!raw) return '';
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function buildQuery(filters: Filters, page: number, size: number) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('size', String(size));
  if (filters.status) params.set('status', filters.status);
  if (filters.calculationType) params.set('calculationType', filters.calculationType);
  if (filters.platform) params.set('platform', filters.platform);
  if (filters.startDate) params.set('startDate', filters.startDate);
  if (filters.endDate) params.set('endDate', filters.endDate);
  return params.toString();
}

/* ==============================
   Sub components
============================== */

function SummaryCard({ label, value, unit }: { label: string; value: number; unit?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-sm md:px-5 md:py-4">
      <div className="text-xs font-medium text-neutral-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-2xl font-semibold tracking-tight text-neutral-900">
          {value.toLocaleString()}
        </span>
        {unit && <span className="text-[11px] text-neutral-400">{unit}</span>}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const success = status === 'SUCCESS';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
        success ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'
      }`}
    >
      {success ? '성공' : '실패'}
    </span>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 py-1.5 text-xs">
      <div className="text-neutral-500">{label}</div>
      <div className="break-all text-neutral-800">{value || '-'}</div>
    </div>
  );
}

/* ==============================
   Page
============================== */

export default function CalculationLogPage() {
  const [items, setItems] = useState<CalculationLogItem[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>(EMPTY_PAGE_INFO);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);

  const [selected, setSelected] = useState<CalculationLogItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${BASE_URL}?${buildQuery(applied, page, size)}`, {
        headers: { 'X-Platform': 'web' },
      });
      const json = (await response.json()) as CalculationLogResponse;
      if (!response.ok) {
        throw new Error(json?.message || '계산 내역을 불러오지 못했습니다.');
      }
      setItems(json.data?.content ?? []);
      setPageInfo(json.data?.page ?? EMPTY_PAGE_INFO);
    } catch (e) {
      setError(e instanceof Error ? e.message : '계산 내역을 불러오지 못했습니다.');
      setItems([]);
      setPageInfo(EMPTY_PAGE_INFO);
    } finally {
      setLoading(false);
    }
  }, [applied, page, size]);

  useEffect(() => {
    load();
  }, [load]);

  const pageNumbers = useMemo(() => {
    const total = pageInfo.totalPages;
    if (total <= 0) return [];
    const windowSize = 5;
    const start = Math.max(0, Math.min(page - 2, total - windowSize));
    const end = Math.min(total, start + windowSize);
    return Array.from({ length: end - start }, (_, index) => start + index);
  }, [page, pageInfo.totalPages]);

  function applyFilters() {
    if (draft.startDate && draft.endDate && draft.startDate > draft.endDate) {
      setError('시작일은 종료일보다 늦을 수 없습니다.');
      return;
    }
    setPage(0);
    setApplied({ ...draft });
  }

  function resetFilters() {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(0);
  }

  const successCount = items.filter((item) => item.status === 'SUCCESS').length;
  const failCount = items.filter((item) => item.status !== 'SUCCESS').length;

  return (
    <div className="min-h-screen bg-neutral-50">
      <main className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        {/* Header */}
        <header className="mb-6 flex flex-col gap-2 md:mb-8">
          <div className="flex items-center gap-2">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 19V5a2 2 0 0 1 2-2h9l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
                <path d="M14 3v5h5" />
                <path d="M8 13h8M8 17h5" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-neutral-900 md:text-3xl">계산 내역 (Admin)</h1>
          </div>
          <p className="text-sm text-neutral-500">
            웹·앱에서 호출한 연차 계산 요청의 성공/실패 내역을 최신순으로 확인합니다.
          </p>
        </header>

        {/* Summary */}
        <section className="mb-5 grid gap-3 sm:grid-cols-3">
          <SummaryCard label="전체 계산 내역" value={pageInfo.totalElements} unit="건" />
          <SummaryCard label="현재 페이지 성공" value={successCount} unit="건" />
          <SummaryCard label="현재 페이지 실패" value={failCount} unit="건" />
        </section>

        {/* Filters */}
        <section className="mb-5 rounded-xl border border-neutral-200 bg-white px-4 py-4 shadow-sm md:px-5">
          <div className="grid gap-3 md:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              시작일
              <input
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              종료일
              <input
                type="date"
                value={draft.endDate}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              상태
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              >
                <option value="">전체</option>
                <option value="SUCCESS">성공</option>
                <option value="FAIL">실패</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              산정방식
              <select
                value={draft.calculationType}
                onChange={(e) => setDraft({ ...draft, calculationType: e.target.value })}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              >
                <option value="">전체</option>
                <option value="1">입사일</option>
                <option value="2">회계연도</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              플랫폼
              <select
                value={draft.platform}
                onChange={(e) => setDraft({ ...draft, platform: e.target.value })}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              >
                <option value="">전체</option>
                <option value="web">Web</option>
                <option value="ios">iOS</option>
                <option value="android">Android</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              표시 개수
              <select
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(0);
                }}
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm text-neutral-800"
              >
                <option value={20}>20개</option>
                <option value={50}>50개</option>
                <option value={100}>100개</option>
              </select>
            </label>
            <div className="flex items-end gap-2 md:col-span-2">
              <button
                onClick={applyFilters}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
              >
                조회
              </button>
              <button
                onClick={resetFilters}
                className="rounded-md border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-50"
              >
                초기화
              </button>
              <button
                onClick={load}
                className="rounded-md border border-neutral-200 px-3 py-1.5 text-xs text-neutral-600 hover:bg-neutral-50"
              >
                새로고침
              </button>
            </div>
          </div>
        </section>

        {loading && (
          <div className="rounded-xl border border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-500">
            데이터를 불러오는 중입니다…
          </div>
        )}
        {error && !loading && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && (
          <section className="rounded-xl border border-neutral-200 bg-white px-4 py-4 shadow-sm md:px-5 md:py-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-neutral-800">계산 내역 목록</h2>
              <span className="text-[11px] text-neutral-400">
                총 {pageInfo.totalElements.toLocaleString()}건 · {pageInfo.page + 1}/
                {Math.max(pageInfo.totalPages, 1)} 페이지
              </span>
            </div>

            {items.length === 0 ? (
              <div className="rounded-lg bg-neutral-50 px-4 py-10 text-center text-sm text-neutral-500">
                조회된 계산 내역이 없습니다.
              </div>
            ) : (
              <div className="overflow-auto rounded-lg border border-neutral-100">
                <table className="min-w-[960px] w-full border-collapse text-sm">
                  <thead className="bg-neutral-50">
                    <tr>
                      {[
                        '번호',
                        '일시',
                        '플랫폼',
                        '산정방식',
                        '입사일',
                        '기준일',
                        '총 연차',
                        '결과',
                        '소요',
                        '상세',
                      ].map((label) => (
                        <th
                          key={label}
                          className="sticky top-0 bg-neutral-50 px-3 py-2 text-left text-xs font-medium text-neutral-500"
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        className="border-t border-neutral-100 hover:bg-neutral-50/60"
                      >
                        <td className="px-3 py-2 text-center text-xs text-neutral-500">{item.id}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-neutral-700">
                          {formatDateTime(item.createdAt)}
                        </td>
                        <td className="px-3 py-2 text-xs text-neutral-700">
                          {platformLabel(item.platform)}
                        </td>
                        <td className="px-3 py-2 text-xs text-neutral-700">
                          {calculationTypeLabel(item.calculationType)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-neutral-700">
                          {item.hireDate || '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-neutral-700">
                          {item.referenceDate || '-'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs font-medium text-neutral-800">
                          {formatDays(item.totalLeaveDays)}
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-neutral-500">
                          {item.elapsedMs === null ? '-' : `${item.elapsedMs}ms`}
                        </td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() => setSelected(item)}
                            className="rounded-md border border-neutral-200 px-2 py-1 text-[11px] text-neutral-600 hover:bg-neutral-50"
                          >
                            보기
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {pageInfo.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 0))}
                  disabled={!pageInfo.hasPrevious}
                  className="rounded-md border border-neutral-200 px-2 py-1 text-xs text-neutral-600 disabled:opacity-40"
                >
                  이전
                </button>
                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    onClick={() => setPage(number)}
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      number === pageInfo.page
                        ? 'bg-blue-600 text-white'
                        : 'border border-neutral-200 text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    {number + 1}
                  </button>
                ))}
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={!pageInfo.hasNext}
                  className="rounded-md border border-neutral-200 px-2 py-1 text-xs text-neutral-600 disabled:opacity-40"
                >
                  다음
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Detail modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">계산 내역 상세 #{selected.id}</h3>
              <button
                onClick={() => setSelected(null)}
                className="rounded-md border border-neutral-200 px-2 py-1 text-xs text-neutral-600 hover:bg-neutral-50"
              >
                닫기
              </button>
            </div>

            <div className="mb-4 rounded-lg border border-neutral-100 bg-neutral-50/60 px-3 py-2">
              <DetailRow label="일시" value={formatDateTime(selected.createdAt)} />
              <DetailRow label="계산 ID" value={selected.calculationId} />
              <DetailRow label="플랫폼" value={platformLabel(selected.platform)} />
              <DetailRow label="산정방식" value={calculationTypeLabel(selected.calculationType)} />
              <DetailRow label="입사일 / 기준일" value={`${selected.hireDate || '-'} / ${selected.referenceDate || '-'}`} />
              <DetailRow label="회계연도" value={selected.fiscalYear || '-'} />
              <DetailRow label="총 연차" value={formatDays(selected.totalLeaveDays)} />
              <DetailRow label="처리 결과" value={selected.status === 'SUCCESS' ? '성공' : '실패'} />
              <DetailRow label="소요 시간" value={selected.elapsedMs === null ? '-' : `${selected.elapsedMs}ms`} />
              {selected.errorMessage && <DetailRow label="오류 메시지" value={selected.errorMessage} />}
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 text-xs font-medium text-neutral-600">요청</div>
                <pre className="max-h-56 overflow-auto rounded-lg bg-neutral-900 px-3 py-2 text-[11px] leading-relaxed text-neutral-100">
{prettyJson(selected.requestJson) || '(없음)'}
                </pre>
              </div>
              <div>
                <div className="mb-1 text-xs font-medium text-neutral-600">응답</div>
                <pre className="max-h-56 overflow-auto rounded-lg bg-neutral-900 px-3 py-2 text-[11px] leading-relaxed text-neutral-100">
{prettyJson(selected.responseJson) || '(없음)'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
