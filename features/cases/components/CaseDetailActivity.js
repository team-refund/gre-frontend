import CaseInteractionForm from './CaseInteractionForm';
import CaseReviewFocus from './CaseReviewFocus';

import CaseRunErrorNotice from './CaseRunErrorNotice';
import CaseRunEvents from './CaseRunEvents';
import CaseRunRetry from './CaseRunRetry';
import CaseSummaryText from './CaseSummaryText';

export default function CaseDetailActivity({
  caseId,
  status,
  latestRun,
  runErrorMessage,
  interactions,
  evidences = [],
}) {
  const caseSummary = latestRun?.caseSummary;
  const canRetry = !runErrorMessage && !['RESOLVED', 'CLOSED'].includes(status)
    && (['PENDING', 'PROCESSING', 'COMPLETED'].includes(latestRun?.status)
      || (latestRun?.status === 'FAILED' && latestRun.retryable));

  return (
    <CaseReviewFocus key={caseId} activeOnEntry={!runErrorMessage && status !== 'NEED_USER_INFO'
      && ['PENDING', 'PROCESSING'].includes(latestRun?.status)}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-gre-border pb-3">
        <h2 id="case-ai-review-heading" className="gre-section-title">AI 검토 현황</h2>
        {canRetry && <CaseRunRetry key={latestRun.id} runId={latestRun.id} />}
      </header>
      <section aria-live="polite" className="space-y-3 leading-8">
        {runErrorMessage ? <CaseRunErrorNotice>{runErrorMessage}</CaseRunErrorNotice> : latestRun ? (
          <CaseRunEvents
            key={latestRun.id}
            runId={latestRun.id}
            initialStatus={latestRun.status}
            initialSteps={latestRun.steps}
          />
        ) : (
          <p className="text-gre-muted">아직 지휘자 실행 기록이 없어요.</p>
        )}
      </section>
      {status === 'NEED_USER_INFO' && (
        <section id="case-additional-info" className="mt-5 scroll-mt-6 border-t border-gre-border pt-4">
          <h3 className="font-bold">지휘자 · 추가 정보 요청</h3>
          {interactions?.errorMessage && <p role="alert">{interactions.errorMessage}</p>}
          {interactions?.data?.items.map((question, index) => (
            <CaseInteractionForm key={question.interactionId} caseId={caseId}
              question={question} evidences={evidences} focusQuestion={index === 0} />
          ))}
          {interactions?.data?.items.length === 0 && (
            <p className="mt-3 text-sm text-gre-muted">답변을 기다리는 질문이 없어요.</p>
          )}
        </section>
      )}
      {!runErrorMessage && latestRun?.status === 'COMPLETED' && (
        <section className="mt-5 border-t border-gre-border pt-4 text-sm leading-6">
          <h3 className="mb-1 text-lg font-semibold">사건 요약</h3>
          {caseSummary ? (
            <CaseSummaryText
              summary={caseSummary}
            />
          ) : <p className="text-gre-muted">저장된 사건 요약이 없어요.</p>}
        </section>
      )}
    </CaseReviewFocus>
  );
}
