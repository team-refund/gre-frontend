import Link from 'next/link';
import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCase, getCaseHistories, getCaseRun, getCaseInteractions, getCasePolicyReview } from '@/features/cases/api/caseApi';
import { buildTimelineEntries, formatTimelineDate } from '@/features/cases/caseTimelineEntries';
import CasePolicyReview from '@/features/cases/components/CasePolicyReview';
import CaseDetailActivity from '@/features/cases/components/CaseDetailActivity';
import CaseStatusActionBar from '@/features/cases/components/CaseStatusActionBar';
import CaseEvidencePhoto from '@/features/cases/components/CaseEvidencePhoto';
import CaseDeleteButton from '@/features/cases/components/CaseDeleteButton';

export default async function CaseDetailPage({ searchParams }) {
  const { id } = await searchParams;
  if (typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id)) {
    const { data, errorMessage } = await getCase(id);
    const action = <ConceptLink href="/cases">내 사건</ConceptLink>;
    if (!data) {
      return (
        <ConceptPage title="사건 상세" action={action}>
          <p role="alert">{errorMessage}</p>
        </ConceptPage>
      );
    }
    const [runResult, interactions, policyReview, histories] = await Promise.all([
      data.latestRun ? getCaseRun(id, data.latestRun.id) : {},
      data.status === 'NEED_USER_INFO' ? getCaseInteractions(id) : null,
      getCasePolicyReview(id, data.latestRun?.id),
      getCaseHistories(id),
    ]);
    const latestRun = runResult.data ?? data.latestRun;
    const recentChanges = buildTimelineEntries(data, null, null, 0, histories.data?.items)
      .slice(0, 4);
    const evidences = data.evidences ?? [];
    const fields = [
      ['판매자', data.merchantName],
      ['판매자 이메일', data.merchantEmail],
      ['구매 사이트', data.purchaseSite],
      ['주문번호', data.orderNumber],
      ['구매일', data.purchaseDate],
      ['결제 금액', data.paymentAmount],
    ];
    return (
      <ConceptPage title={data.title} description={`사건 #${id}`} action={(
        <div className="flex flex-wrap items-start gap-2">
          {action}
          <CaseDeleteButton caseId={id} title={data.title} redirectTo="/cases" />
        </div>
      )}>
        <div className="gre-case-detail">
          <ConceptCard title="사건 정보" className="mb-6" collapsible>
            <dl className="gre-case-info grid gap-6 @xl:grid-cols-3">
              {fields.map(([label, value]) => (
                <div key={label}>
                  <dt className="mb-2 text-gre-muted">{label}</dt>
                  <dd className="wrap-anywhere">{value ?? '—'}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 border-t border-gre-border pt-5">
              <h3 className="gre-subsection-title mb-3">사용자 요구사항</h3>
              <p className="gre-case-requirement">
                {data.requirement || '등록된 요구사항이 없어요.'}
              </p>
            </div>
          </ConceptCard>
          <ConceptCard className="mb-6">
            <CaseStatusActionBar caseId={id} status={data.status}
              emailDrafts={data.emailDrafts}
              runStatus={latestRun?.status} nextAction={latestRun?.nextAction} />
            <CaseDetailActivity
              caseId={id}
              status={data.status}
              latestRun={latestRun}
              runErrorMessage={runResult.errorMessage}
              interactions={interactions}
              evidences={evidences}
            />
          </ConceptCard>
          <div className="grid items-stretch gap-6 @3xl:grid-cols-2">
            <ConceptCard title="사건 타임라인" className="flex flex-col">
              {recentChanges.length > 0 ? (
                <ol className="divide-y divide-gre-border text-sm">
                  {recentChanges.map(({ label, date, historyId }) => (
                    <li key={historyId ?? label} className="flex items-start gap-3 py-2">
                      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center
                        rounded-full bg-gre-selection text-gre-accent">
                        <svg viewBox="0 0 16 16" className="size-3.5" fill="none"
                          stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
                          strokeLinejoin="round">
                          <path d="m3.5 8 3 3 6-6" />
                        </svg>
                      </span>
                      <div>
                        <p className="leading-6 font-semibold">{label}</p>
                        <time dateTime={date} className="mt-0.5 block text-xs text-gre-muted">
                          {formatTimelineDate(date)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-gre-muted">표시할 사건 기록이 없어요.</p>}
              <div className="mt-auto pt-3 text-center">
                <Link href={{ pathname: '/cases/detail/timeline', query: { id } }}
                  aria-label="사건 타임라인 더보기"
                  className="inline-block rounded-sm px-2 py-1 text-sm font-semibold text-gre-accent hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent">
                  더보기
                </Link>
              </div>
            </ConceptCard>
            <ConceptCard title="증빙 자료" className="flex flex-col">
              {evidences.length ? (
                <ul className="divide-y divide-gre-border text-sm">
                  {evidences.slice(0, 4).map((evidence) => (
                    <li key={evidence.id}>
                      <Link
                        href={{
                          pathname: '/cases/detail/evidence',
                          query: { id, evidenceId: String(evidence.id) },
                        }}
                        className="flex items-center gap-3 rounded-sm py-2 font-medium hover:text-gre-accent focus-visible:outline-2 focus-visible:outline-gre-accent"
                      >
                        <CaseEvidencePhoto caseId={id} evidence={evidence} thumbnail />
                        <span className="min-w-0 wrap-anywhere">{evidence.filename || '증빙 자료'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-gre-muted">등록된 증빙 자료가 없어요.</p>}
              <div className="mt-auto pt-3 text-center">
                <Link href={{ pathname: '/cases/detail/evidence', query: { id } }}
                  aria-label="증빙 자료 더보기"
                  className="inline-block rounded-sm px-2 py-1 text-sm font-semibold text-gre-accent hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent">
                  더보기
                </Link>
              </div>
            </ConceptCard>
          </div>
          <ConceptCard title="정책 근거" className="mt-6">
            <CasePolicyReview result={policyReview} />
          </ConceptCard>
        </div>
      </ConceptPage>
    );
  }
  return (
    <ConceptPage title="사건을 찾을 수 없어요"
      action={<ConceptLink href="/cases">내 사건</ConceptLink>} />
  );
}
