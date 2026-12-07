import Link from 'next/link';
import { getCases, getCaseTotals } from '@/features/cases/api/caseApi';

import RefundCaseCount from './RefundCaseCount';

export default async function RefundCaseSummary() {
  const results = await Promise.all(
    [undefined, 'WAITING_APPROVAL', 'RESOLVED', 'CLOSED'].map((status) => getCases(0, status)),
  );
  const isGuest = results.every((result) => result.status === 401);
  if (!isGuest && results.some((result) => !result.data)) return null;

  let totals;
  let approval;
  if (isGuest) {
    totals = await getCaseTotals();
  } else {
    const [totalCount, approvalCount, resolved, closed] = results.map(
      ({ data }) => data.totalElements,
    );
    totals = { totalCount, finishedCount: resolved + closed };
    approval = approvalCount;
  }

  const counts = [
    {
      label: '전체 사건',
      count: totals?.totalCount,
      description: isGuest ? '서비스에 등록된 모든 환불 요청' : '나의 모든 환불 요청',
    },
    {
      label: '진행 중',
      count: totals ? Math.max(0, totals.totalCount - totals.finishedCount) : undefined,
      description: '등록 · 분석 · 대응 중인 사건',
    },
    ...(!isGuest
      ? [{ label: '승인 대기', count: approval, description: '확인과 승인이 필요한 사건' }]
      : []),
    { label: '해결·종료', count: totals?.finishedCount, description: '해결되거나 종료된 사건' },
  ];
  return (
    <section className={isGuest ? 'mt-10 @2xl:mt-12' : 'mt-7'}
      aria-labelledby="case-status-heading">
      {isGuest ? (
        <h2 id="case-status-heading" className="text-center text-xl font-bold @2xl:text-2xl">
          {totals ? (
            <>
              지금까지 총{' '}
              <span className="text-gre-accent">{totals.finishedCount.toLocaleString('ko-KR')}건</span>의
              사건을 해결했어요.
            </>
          ) : '전체 환불 사건 현황'}
        </h2>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="case-status-heading" className="text-2xl font-bold @2xl:text-[28px]">
            내 환불 사건 현황
          </h2>
          <Link href="/cases" className="text-sm font-semibold text-gre-accent hover:underline">
            전체 사건 보기 →
          </Link>
        </div>
      )}
      <dl className={`grid gap-3 @3xl:gap-4 ${isGuest
        ? 'mt-4 grid-cols-1 @md:grid-cols-3' : 'mt-3 grid-cols-2 @3xl:grid-cols-4'}`}>
        {counts.map(({ label, count, description }) => (
          <div
            key={label}
            className={`gre-status-card ${isGuest ? 'px-4 py-3' : ''}`}
          >
            <dt className="text-base font-bold text-gre-text">{label}</dt>
            <dd className={`mt-1.5 flex items-baseline gap-1 font-black text-gre-accent tabular-nums
              ${isGuest ? 'text-2xl leading-8' : 'text-[32px] leading-9'}`}>
              {count === undefined ? <span aria-label="집계 조회 불가">—</span> : (
                <>
                  <RefundCaseCount count={count} />
                  <span className="text-sm font-medium text-gre-text">건</span>
                </>
              )}
            </dd>
            <dd className="mt-2 text-xs text-gre-muted">{description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
