import { ConceptBadge, ConceptCard, ConceptLink } from '@/components/ui/ConceptLayout';
import CaseInteractionForm from './CaseInteractionForm';

import CaseRequirementCard from './CaseRequirementCard';
import CaseRunSteps from './CaseRunSteps';
import CaseRunEvents from './CaseRunEvents';

const RUN_STATUS = {
  PENDING: '대기 중',
  PROCESSING: '처리 중',
  COMPLETED: '완료',
  FAILED: '실패',
  CANCELLED: '취소됨',
};

const DRAFT_STATUS = {
  DRAFT: '초안',
  FINALIZED: '확정',
};

function draftHref(draftId) {
  return {
    pathname: '/cases/detail/email-draft',
    query: { draftId: String(draftId) },
  };
}

export default function CaseDetailActivity({
  caseId,
  status,
  requirement,
  latestRun,
  runErrorMessage,
  emailDrafts = [],
  interactions,
  evidences = [],
}) {
  const caseSummary = latestRun?.caseSummary;

  return (
    <>
      <ConceptCard title="이메일 초안 목록" className="mb-6">
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-4">
            <ConceptLink href="/cases/detail/email-draft?preview=generate">샘플 초안 생성 →</ConceptLink>
          </div>
        )}
        {emailDrafts.length > 0 ? (
          <ul className="divide-y divide-gre-border">
            {emailDrafts.map((draft) => (
              <li key={draft.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="mb-1 wrap-anywhere text-sm font-semibold">
                    {draft.subject || '제목 없는 초안'}
                  </p>
                  <ConceptBadge>
                    {Object.hasOwn(DRAFT_STATUS, draft.status)
                      ? DRAFT_STATUS[draft.status]
                      : '상태 확인 필요'}
                  </ConceptBadge>
                </div>
                <ConceptLink href={draftHref(draft.id)}>초안 보기 →</ConceptLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gre-muted">아직 생성된 이메일 초안이 없어요.</p>
        )}
      </ConceptCard>
      <ConceptCard className="mb-6">
        <header className="mb-3 border-b border-gre-border pb-3">
          <h2 className="text-lg font-bold">사용자 요구사항</h2>
        </header>
        <CaseRequirementCard
          key={caseId}
          caseId={caseId}
          requirement={requirement}
          canEdit={status !== 'RESOLVED' && status !== 'CLOSED'}
        />
        <section aria-live="polite" className="mt-6 space-y-2 border-t border-gre-border pt-4 text-sm leading-6">
          <h3 className="text-lg font-bold">{latestRun ? `AI Run ${latestRun.id}` : '지휘자 실행 상태'}</h3>
          {runErrorMessage ? <p role="alert">{runErrorMessage}</p> : latestRun ? (
            <>
              {['PENDING', 'PROCESSING'].includes(latestRun.status) && (
                <CaseRunEvents key={latestRun.id} runId={latestRun.id} />
              )}
              <ConceptBadge tone={latestRun.status === 'COMPLETED' ? 'success' : 'neutral'}>
                {Object.hasOwn(RUN_STATUS, latestRun.status)
                  ? RUN_STATUS[latestRun.status]
                  : '상태 확인 필요'}
              </ConceptBadge>
              {latestRun.status === 'FAILED' && <p>최근 지휘자 실행에 실패했어요.</p>}
              {latestRun.status === 'FAILED' && latestRun.retryable && (
                <p className="text-gre-muted">일시적인 오류예요. 잠시 후 요구사항을 수정하여 다시 요청할 수 있어요.</p>
              )}
              {latestRun.status === 'CANCELLED' && (
                <p className="text-gre-muted">새 요청으로 대체되어 실행이 취소되었어요.</p>
              )}
              {caseSummary && (
                <div className="py-2">
                  <h4 className="mb-1 font-semibold">사건 요약</h4>
                  <p className="whitespace-pre-wrap wrap-anywhere">{caseSummary}</p>
                </div>
              )}
              {latestRun.steps?.length > 0 && (
                <CaseRunSteps steps={latestRun.steps} />
              )}
            </>
          ) : (
            <p className="text-gre-muted">아직 지휘자 실행 기록이 없어요.</p>
          )}
        </section>
        {status === 'NEED_USER_INFO' && (
          <section className="mt-5 border-t border-gre-border pt-4">
            <h3 className="font-bold">지휘자 · 추가 정보 요청</h3>
            {interactions?.errorMessage && <p role="alert">{interactions.errorMessage}</p>}
            {interactions?.data?.items.map((question) => (
              <CaseInteractionForm key={question.interactionId} caseId={caseId}
                question={question} evidences={evidences} />
            ))}
            {interactions?.data?.items.length === 0 && (
              <p className="mt-3 text-sm text-gre-muted">답변을 기다리는 질문이 없어요.</p>
            )}
          </section>
        )}
      </ConceptCard>
    </>
  );
}
