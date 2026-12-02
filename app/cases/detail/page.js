import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCase, getCaseHistories, getCaseRun, getCaseInteractions, getCasePolicyReview } from '@/features/cases/api/caseApi';
import CasePolicyReview from '@/features/cases/components/CasePolicyReview';
import { getCaseStatusLabel } from '@/features/cases/caseDisplay';
import CaseDetailActivity from '@/features/cases/components/CaseDetailActivity';
import CaseMilestones from '@/features/cases/components/CaseMilestones';
import CaseLifecycleActions from '@/features/cases/components/CaseLifecycleActions';
import { formatTimelineDate, getTimelineHistoryLabel } from '@/features/cases/caseTimelineEntries';

export default async function CaseDetailPage({ searchParams }) {
  const { id } = await searchParams;
  if (typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id)) {
    const { data, errorMessage } = await getCase(id);
    const action = <ConceptLink href="/cases">← 내 사건</ConceptLink>;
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
    const processHistory = (histories.data?.items ?? []).filter((item) => !getTimelineHistoryLabel(item));
    const fields = [
      ['업무 상태', getCaseStatusLabel(data.status)],
      ['판매자', data.merchantName],
      ['판매자 이메일', data.merchantEmail],
      ['구매 사이트', data.purchaseSite],
      ['주문번호', data.orderNumber],
      ['구매일', data.purchaseDate],
      ['결제 금액', data.paymentAmount],
    ];
    return (
      <ConceptPage title={data.title} description={`사건 #${id}`} action={action}>
        <ConceptCard title="사건 정보" className="mb-6">
          <dl className="grid gap-4 text-sm @xl:grid-cols-3">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="mb-2 text-gre-muted">{label}</dt>
                <dd className="wrap-anywhere">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          <CaseLifecycleActions caseId={id} status={data.status}
            nextAction={(runResult.data ?? data.latestRun)?.nextAction} />
        </ConceptCard>
        <CaseDetailActivity
          caseId={id}
          status={data.status}
          requirement={data.requirement}
          latestRun={runResult.data}
          runErrorMessage={runResult.errorMessage}
          emailDrafts={data.emailDrafts}
          interactions={interactions}
          evidences={data.evidences ?? []}
        />
        <div className="grid gap-6 @3xl:grid-cols-2">
          <ConceptCard title="사건 타임라인">
            <CaseMilestones createdAt={data.createdAt} resolvedAt={data.resolvedAt} compact />
            <ConceptLink href={{ pathname: '/cases/detail/timeline', query: { id } }}>
              자세히 보기 →
            </ConceptLink>
            <ConceptLink href={{ pathname: '/cases/detail/runs', query: { id } }}>
              지휘자 실행 목록 →
            </ConceptLink>
            {(processHistory.length > 0 || histories.errorMessage) && (
              <details className="mt-4 border-t border-gre-border pt-3 text-sm">
                <summary className="cursor-pointer font-medium">상태 변경 상세</summary>
                {histories.errorMessage && <p role="alert" className="mt-2">{histories.errorMessage}</p>}
                <ol className="mt-2 divide-y divide-gre-border">
                  {processHistory.map((item) => (
                    <li key={item.id} className="py-2">
                      <p>{item.description || getCaseStatusLabel(item.status)}</p>
                      <time dateTime={item.createdAt} className="text-gre-muted">
                        {formatTimelineDate(item.createdAt)}
                      </time>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </ConceptCard>
          <ConceptCard title="증빙 및 정책 근거">
            <CasePolicyReview result={policyReview} />
            <p className="mb-4 text-sm text-gre-muted">거래 증빙 자료와 분석 상태를 확인하세요.</p>
            <ConceptLink href={{ pathname: '/cases/detail/evidence', query: { id } }}>
              증빙·정책 근거 확인
            </ConceptLink>
          </ConceptCard>
        </div>
      </ConceptPage>
    );
  }
  return (
    <ConceptPage title="사건을 찾을 수 없어요"
      action={<ConceptLink href="/cases">← 내 사건</ConceptLink>} />
  );
}
