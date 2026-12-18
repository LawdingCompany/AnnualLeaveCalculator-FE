import { useEffect, useMemo, useState, type ReactNode } from 'react';

type StatType = 'CALCULATE' | 'CALENDAR_DAU';

type StatRow = {
  recordDate: string; // '2025-11-19'
  statType: StatType;
  web: number;
  ios: number;
  android: number;
};

type ApiResponse = {
  status: string;
  message: string;
  data: StatRow[];
  timestamp: string;
};

type TabConfig = {
  key: StatType;
  label: string;
  title: string;
  description: string;
  totalLabel: string;
  avgLabel: string;
  avgUnit: string;
  tableTitle: string;
  webSubLabel: string;
  iosSubLabel: string;
  androidSubLabel: string;
};

// prod(www.lawding.net)에서는 같은 출처의 Nginx Basic Auth 프록시(/v1/admin/)로 호출
const API_BASE = import.meta.env.PROD ? '' : import.meta.env.VITE_API_BASE;
const API_URL = `${API_BASE}/v1/admin/stats?statType=ALL`;

const TABS: TabConfig[] = [
  {
    key: 'CALCULATE',
    label: '연차 계산 요청',
    title: '요청 통계 (Admin)',
    description:
      'LAWDING 연차 계산 요청량(POST /annual-leaves/calculate)을 한눈에 확인할 수 있는 관리자 전용 페이지입니다.',
    totalLabel: '총 요청 수',
    avgLabel: '일일 평균 요청 수',
    avgUnit: '번',
    tableTitle: '일자별 요청량',
    webSubLabel: '2025.09.29 ~',
    iosSubLabel: '2025.09.29 ~',
    androidSubLabel: '2026.02.19 ~',
  },
  {
    key: 'CALENDAR_DAU',
    label: '캘린더 DAU',
    title: '캘린더 DAU 통계 (Admin)',
    description:
      '로그인한 사용자가 캘린더·대시보드 등 인증 API를 그날 처음 호출했을 때 1회만 집계한 일별 활성 사용자 수(DAU)입니다.',
    totalLabel: '총 DAU 합계',
    avgLabel: '일일 평균 DAU',
    avgUnit: '명',
    tableTitle: '일자별 DAU',
    webSubLabel: '집계 시작 2026.12.18',
    iosSubLabel: '집계 시작 2026.12.18',
    androidSubLabel: '집계 시작 2026.12.18',
  },
];

function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatKR(dateStr: string) {
  const d = parseDate(dateStr);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}.${mm}.${dd}`;
}

function todayKR() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function StatCard({
  label,
  value,
  unit = '개',
  subLabel,
}: {
  label: string;
  value: string | number | ReactNode;
  unit?: string;
  subLabel?: string;
}) {
  const isPrimitive = typeof value === 'string' || typeof value === 'number';

  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 shadow-sm md:px-5 md:py-4">
      <div className="text-xs font-medium text-neutral-500">{label}</div>

      <div className="mt-1">
        {isPrimitive ? (
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-semibold tracking-tight text-neutral-900">{value}</span>
            <span className="text-[11px] text-neutral-400">{unit}</span>
          </div>
        ) : (
          value
        )}
      </div>

      {subLabel && <div className="mt-1 text-[11px] text-neutral-400">{subLabel}</div>}
    </div>
  );
}

export default function AdminStatsPage() {
  const [rows, setRows] = useState<StatRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StatType>('CALCULATE');

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(API_URL, {
          headers: { 'X-Platform': 'web' },
        });
        if (!res.ok) throw new Error('Failed to load stats');
        const json = (await res.json()) as ApiResponse;
        setRows(json.data ?? []);
      } catch (e) {
        setError('통계 데이터를 불러오지 못했습니다.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const tab = useMemo(
    () => TABS.find((t) => t.key === activeTab) ?? TABS[0],
    [activeTab],
  );

  const data = useMemo(
    () => (rows ?? []).filter((row) => row.statType === activeTab),
    [rows, activeTab],
  );

  const metrics = useMemo(() => {
    if (data.length === 0) {
      return {
        totalWeb: 0,
        totalIos: 0,
        totalAndroid: 0,
        totalAll: 0,
        avgPerDay: 0,
        avgWebPerDay: 0,
        avgIosPerDay: 0,
        avgAndroidPerDay: 0,
        last7Total: 0,
        last30Total: 0,
        latestDate: null as string | null,
        maxWeb: 0,
        maxIos: 0,
        maxAndroid: 0,
      };
    }

    let totalWeb = 0;
    let totalIos = 0;
    let totalAndroid = 0;
    let last7Total = 0;
    let last30Total = 0;
    let latestTime = 0;

    for (const row of data) {
      totalWeb += row.web;
      totalIos += row.ios;
      totalAndroid += row.android;

      const t = parseDate(row.recordDate).getTime();
      if (t > latestTime) latestTime = t;
    }

    const totalAll = totalWeb + totalIos + totalAndroid;
    const avgPerDay = totalAll / data.length;
    const avgWebPerDay = totalWeb / data.length;
    const avgIosPerDay = totalIos / data.length;
    const avgAndroidPerDay = totalAndroid / data.length;

    const latest = new Date(latestTime);
    latest.setHours(0, 0, 0, 0);

    const last7Start = new Date(latest);
    last7Start.setDate(latest.getDate() - 6);

    const last30Start = new Date(latest);
    last30Start.setDate(latest.getDate() - 29);

    for (const row of data) {
      const dayTotal = row.web + row.ios + row.android;
      const t = parseDate(row.recordDate);
      t.setHours(0, 0, 0, 0);

      if (t >= last7Start && t <= latest) last7Total += dayTotal;
      if (t >= last30Start && t <= latest) last30Total += dayTotal;
    }

    const yyyy = latest.getFullYear();
    const mm = String(latest.getMonth() + 1).padStart(2, '0');
    const dd = String(latest.getDate()).padStart(2, '0');

    let maxWeb = 0;
    let maxIos = 0;
    let maxAndroid = 0;

    for (const row of data) {
      if (row.web > maxWeb) maxWeb = row.web;
      if (row.ios > maxIos) maxIos = row.ios;
      if (row.android > maxAndroid) maxAndroid = row.android;
    }

    return {
      totalWeb,
      totalIos,
      totalAndroid,
      totalAll,
      avgPerDay,
      avgWebPerDay,
      avgIosPerDay,
      avgAndroidPerDay,
      last7Total,
      last30Total,
      latestDate: `${yyyy}-${mm}-${dd}`,
      maxWeb,
      maxIos,
      maxAndroid,
    };
  }, [data]);

  return (
    <div className="min-h-screen bg-neutral-50">
      <main className="mx-auto max-w-5xl px-4 py-6 md:py-10">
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
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
                <path d="M8 18v-4l2-2 2 2 4-4" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-neutral-900 md:text-3xl">{tab.title}</h1>
          </div>
          <p className="text-sm text-neutral-500">{tab.description}</p>
          {metrics.latestDate && (
            <p className="text-xs text-neutral-400">조회일 : {formatKR(todayKR())} (현재 날짜)</p>
          )}
        </header>

        {/* 통계 구분 탭 (CALCULATE / CALENDAR_DAU) */}
        <div className="mb-6 flex flex-wrap items-center gap-2" role="tablist">
          {TABS.map((t) => {
            const count = (rows ?? []).filter((row) => row.statType === t.key).length;
            const active = t.key === activeTab;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={
                  active
                    ? 'inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm'
                    : 'inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50'
                }
              >
                {t.label}
                <span
                  className={
                    active
                      ? 'rounded-full bg-blue-500 px-1.5 py-[1px] text-[10px] font-medium text-white'
                      : 'rounded-full bg-neutral-100 px-1.5 py-[1px] text-[10px] font-medium text-neutral-500'
                  }
                >
                  {count}일
                </span>
              </button>
            );
          })}
        </div>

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

        {!loading && !error && rows && data.length === 0 && (
          <div className="rounded-xl border border-neutral-200 bg-white px-4 py-6 text-sm text-neutral-500">
            아직 {tab.label} 기록이 없습니다.
          </div>
        )}

        {!loading && !error && rows && data.length > 0 && (
          <>
            <section className="mb-8 grid gap-3 md:grid-cols-6">
              <StatCard
                label={tab.totalLabel}
                value={metrics.totalAll.toLocaleString()}
                subLabel="총 합계(Web + iOS + Android)"
              />
              <StatCard
                label="WEB"
                value={metrics.totalWeb.toLocaleString()}
                subLabel={tab.webSubLabel}
              />
              <StatCard
                label="iOS"
                value={metrics.totalIos.toLocaleString()}
                subLabel={tab.iosSubLabel}
              />
              <StatCard
                label="ANDROID"
                value={metrics.totalAndroid.toLocaleString()}
                subLabel={tab.androidSubLabel}
              />
              <StatCard
                label={tab.avgLabel}
                value={
                  <div className="flex flex-col">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-semibold tracking-tight text-neutral-900">
                        {metrics.avgPerDay.toFixed(1)}
                      </span>
                      <span className="text-[11px] text-neutral-400">{tab.avgUnit}</span>
                    </div>
                    <div className="mt-1 text-xs text-neutral-500 break-words">
                      ({metrics.avgWebPerDay.toFixed(1)} + {metrics.avgIosPerDay.toFixed(1)} +{' '}
                      {metrics.avgAndroidPerDay.toFixed(1)})
                    </div>
                  </div>
                }
                subLabel="전체(Web + iOS + Android)"
              />
              <StatCard
                label="최근 7일 합계"
                value={metrics.last7Total.toLocaleString()}
                subLabel="조회일 기준 7일 내"
              />
            </section>

            <section className="mb-8 grid gap-3 md:grid-cols-[2fr_1fr]">
              <div className="rounded-xl border border-neutral-200 bg-white px-4 py-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-neutral-800">최근 30일 {tab.label}</h2>
                  <span className="rounded-full bg-neutral-100 px-2 py-[2px] text-[11px] text-neutral-500">
                    합계 기준
                  </span>
                </div>
                <div className="mt-1 text-2xl font-semibold text-neutral-900">
                  {metrics.last30Total.toLocaleString()}
                  <span className="text-[11px] text-neutral-400"> 개</span>
                </div>
                <p className="mt-1 text-[11px] text-neutral-400">
                  최신 기록일을 포함한 30일 이내의 총 합계입니다. (데이터가 30일 미만이면 전체를 기준으로
                  계산)
                </p>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white px-4 py-4 shadow-sm">
                <h2 className="text-sm font-semibold text-neutral-800">데이터 개요</h2>
                <ul className="mt-2 space-y-1 text-xs text-neutral-600">
                  <li className="flex justify-between">
                    <span>기록 일수</span>
                    <span>{data.length} 일</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Web 비율</span>
                    <span>
                      {metrics.totalAll
                        ? ((metrics.totalWeb / metrics.totalAll) * 100).toFixed(1)
                        : '0.0'}{' '}
                      %
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span>iOS 비율</span>
                    <span>
                      {metrics.totalAll
                        ? ((metrics.totalIos / metrics.totalAll) * 100).toFixed(1)
                        : '0.0'}{' '}
                      %
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span>Android 비율</span>
                    <span>
                      {metrics.totalAll
                        ? ((metrics.totalAndroid / metrics.totalAll) * 100).toFixed(1)
                        : '0.0'}{' '}
                      %
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            <section className="rounded-xl border border-neutral-200 bg-white px-4 py-4 shadow-sm md:px-5 md:py-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-neutral-800">{tab.tableTitle}</h2>
                <span className="text-[11px] text-neutral-400">조회일 기준 내림차순 정렬</span>
              </div>

              <div className="max-h-[520px] overflow-auto rounded-lg border border-neutral-100">
                <table className="min-w-full border-collapse text-sm">
                  <thead className="bg-neutral-50">
                    <tr>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-left text-xs font-medium text-neutral-500">
                        날짜
                      </th>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-right text-xs font-medium text-neutral-500">
                        WEB
                      </th>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-right text-xs font-medium text-neutral-500">
                        iOS
                      </th>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-right text-xs font-medium text-neutral-500">
                        Android
                      </th>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-right text-xs font-medium text-neutral-500">
                        합계
                      </th>
                      <th className="sticky top-0 bg-neutral-50 px-3 py-2 text-xs font-medium text-neutral-500">
                        비고
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data
                      .slice()
                      .sort(
                        (a, b) =>
                          parseDate(b.recordDate).getTime() - parseDate(a.recordDate).getTime(),
                      )
                      .map((row) => {
                        const total = row.web + row.ios + row.android;
                        const isToday = metrics.latestDate === row.recordDate;

                        return (
                          <tr
                            key={`${row.statType}-${row.recordDate}`}
                            className="border-t border-neutral-100 hover:bg-neutral-50/60"
                          >
                            <td className="px-3 py-2 text-xs text-neutral-700">
                              {formatKR(row.recordDate)}
                            </td>
                            <td className="px-3 py-2 text-right text-neutral-800">
                              {row.web.toLocaleString()}
                            </td>
                            <td className="px-3 py-2 text-right text-neutral-800">
                              {row.ios.toLocaleString()}
                            </td>
                            <td className="px-3 py-2 text-right text-neutral-800">
                              {row.android.toLocaleString()}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-neutral-900">
                              {total.toLocaleString()}
                            </td>
                            <td className="space-x-1 px-3 py-2 text-center text-xs">
                              {isToday && (
                                <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-[2px] text-[11px] font-medium text-blue-700">
                                  최신일
                                </span>
                              )}
                              {row.web === metrics.maxWeb && metrics.maxWeb > 0 && (
                                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-[2px] text-[11px] font-medium text-emerald-700">
                                  WEB 최대
                                </span>
                              )}
                              {row.ios === metrics.maxIos && metrics.maxIos > 0 && (
                                <span className="inline-flex items-center rounded-full bg-purple-50 px-2 py-[2px] text-[11px] font-medium text-purple-700">
                                  iOS 최대
                                </span>
                              )}
                              {row.android === metrics.maxAndroid && metrics.maxAndroid > 0 && (
                                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-[2px] text-[11px] font-medium text-amber-700">
                                  ANDROID 최대
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
