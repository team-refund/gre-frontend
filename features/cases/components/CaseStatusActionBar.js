import Link from 'next/link';

import { getCaseStatusLabel, hasCaseLifecycleActions } from '../caseDisplay';
import CaseLifecycleActions from './CaseLifecycleActions';

const STATUS_GUIDANCE = {
  REGISTERED: '사건이 등록되었어요. AI 검토가 시작되면 진행 상황을 확인할 수 있어요.',
  ANALYZING: 'AI가 사건과 자료를 검토하고 있어요. 아래에서 진행 상황을 확인하세요.',
  NEED_USER_INFO: '검토에 필요한 추가 정보가 있어요. 아래 질문에 답변해 주세요.',
  WAITING_APPROVAL: '작성된 이메일 초안을 확인하고 승인해 주세요.',
  WAITING_SEND: '승인된 이메일 초안을 확인하고 발송해 주세요.',
  RESOLVED: '환불이 확인되었어요. 사건을 종료할 수 있어요.',
  CLOSED: '종료된 사건이에요. 아래에서 처리 기록을 확인할 수 있어요.',
};

const CASE_STAGES = [
  { label: '등록', statuses: ['REGISTERED'] },
  { label: '검토', statuses: ['ANALYZING', 'NEED_USER_INFO'] },
  { label: '대응', statuses: ['WAITING_APPROVAL', 'WAITING_SEND', 'IN_PROGRESS'] },
  { label: '환불 확인', statuses: ['WAITING_REFUND'] },
  { label: '완료', statuses: ['RESOLVED', 'CLOSED'] },
];

export default function CaseStatusActionBar({ caseId, status, runStatus, nextAction, emailDrafts = [] }) {
  const currentStage = CASE_STAGES.findIndex((stage) => stage.statuses.includes(status));
  const latestDraft = emailDrafts.reduce((latest, draft) => (
    !latest || BigInt(draft.id) > BigInt(latest.id) ? draft : latest
  ), null);

  const hasDraft = latestDraft && latestDraft.status !== 'SENT';
  const hasRunFailure = runStatus === 'FAILED' && !['RESOLVED', 'CLOSED'].includes(status);
  const needsUserInfo = status === 'NEED_USER_INFO';
  const hasLifecycleActions = hasCaseLifecycleActions(status);
  const progressBarColor = hasRunFailure ? 'bg-red-500'
    : needsUserInfo ? 'bg-yellow-500' : 'bg-gre-accent';
  const currentStageTextColor = hasRunFailure ? 'text-red-700'
    : needsUserInfo ? 'text-yellow-800' : 'text-gre-accent';
  const currentStatusLabel = hasRunFailure ? 'AI 검토 실패' : getCaseStatusLabel(status);
  const guidance = hasRunFailure
    ? 'AI 검토를 완료하지 못했어요. 아래에서 검토 현황을 확인해 주세요.'
    : STATUS_GUIDANCE[status];

  return (
    <section aria-label="사건 업무 상태 및 작업">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="gre-section-title">업무 진행 상태</h2>
      </div>
      <div className="overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-gre-accent"
        tabIndex={0} role="region" aria-label="전체 업무 단계, 가로로 스크롤할 수 있어요">
        <ol className="grid min-w-[560px] grid-cols-5 gap-2 text-sm leading-snug"
          aria-label="사건 진행 단계">
          {CASE_STAGES.map((stage, index) => {
            const isCurrent = index === currentStage;
            const barColor = index <= currentStage ? progressBarColor : 'bg-gre-border';

            return (
              <li key={stage.label} aria-current={isCurrent ? 'step' : undefined}
                className="min-w-0">
                <span aria-hidden="true"
                  className={`block h-3 rounded-sm ${barColor}`} />
                <p className={`mt-3 ${isCurrent
                  ? `font-bold ${currentStageTextColor}` : 'font-medium text-gre-muted'}`}>
                  {stage.label}
                </p>
                {isCurrent && (
                  <p className="mt-1 text-xs font-semibold text-gre-text">{currentStatusLabel}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {hasDraft || needsUserInfo || hasLifecycleActions ? (
        <div className="mt-4 space-y-3 rounded-lg border border-gre-border bg-gre-canvas px-4 py-3">
          {(guidance || hasDraft || needsUserInfo) && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {guidance && <p className="text-sm leading-6">{guidance}</p>}
              {(hasDraft || needsUserInfo) && (
                <div className="gre-case-action-buttons ml-auto flex flex-wrap items-center justify-end gap-2">
                  {hasDraft && (
                    <Link className="gre-button gre-button-primary" href={{
                      pathname: '/cases/detail/email-draft',
                      query: { draftId: String(latestDraft.id) },
                    }}>
                      이메일 초안 확인하기
                    </Link>
                  )}
                  {needsUserInfo && (
                    <Link className="gre-button gre-button-primary" href="#case-additional-info">
                      추가 정보 답변하기
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
          {hasLifecycleActions && (
            <CaseLifecycleActions
              caseId={caseId} status={status} nextAction={nextAction} className="min-w-0"
            />
          )}
        </div>
      ) : guidance && (
        <p className="mt-4 border-t border-gre-border pt-4 text-sm leading-6">{guidance}</p>
      )}
    </section>
  );
}
