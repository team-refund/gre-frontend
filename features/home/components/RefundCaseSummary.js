import Link from 'next/link';
import { getCases } from '@/features/cases/api/caseApi';

export default async function RefundCaseSummary() {
  const results = await Promise.all(
    [undefined, 'WAITING_APPROVAL', 'RESOLVED', 'CLOSED'].map((status) => getCases(0, status)),
  );
  if (results.some((result) => !result.data)) return null;

  const [all, approval, resolved, closed] = results.map((result) => result.data.totalElements);
  const finished = resolved + closed;
  const counts = [
    { label: '전체 사건', count: all, description: '나의 모든 환불 요청' },
    { label: '진행 중', count: Math.max(0, all - finished), description: '등록 · 분석 · 대응 중인 사건' },
    { label: '승인 대기', count: approval, description: '확인과 승인이 필요한 사건' },
    { label: '해결·종료', count: finished, description: '해결되거나 종료된 사건' },
  ];
  return (
    <section className="mt-7" aria-labelledby="case-status-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="case-status-heading" className="text-2xl font-bold @2xl:text-[28px]">
          내 환불 사건 현황
        </h2>
        <Link href="/cases" className="text-sm font-semibold text-gre-accent hover:underline">
          전체 사건 보기 →
        </Link>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4">
        {counts.map(({ label, count, description }) => (
          <div
            key={label}
            className="rounded-[10px] border border-gre-border bg-white p-4 @3xl:p-6"
          >
            <dt className="text-xs text-gre-muted">{label}</dt>
            <dd className="mt-3 text-[32px] leading-9 font-bold">{count.toLocaleString('ko-KR')}</dd>
            <dd className="mt-2 text-xs text-gre-muted">{description}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
