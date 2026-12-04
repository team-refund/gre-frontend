import Link from 'next/link';

import CaseLifecycleActions from './CaseLifecycleActions';

const STATUS_GUIDANCE = {
  REGISTERED: '사건이 등록되었어요. AI 검토가 시작되면 진행 상황을 확인할 수 있어요.',
  ANALYZING: 'AI가 사건과 자료를 검토하고 있어요. 아래에서 진행 상황을 확인하세요.',
  NEED_USER_INFO: '검토에 필요한 추가 정보가 있어요. 아래 질문에 답변해 주세요.',
  WAITING_APPROVAL: '작성된 이메일 초안을 확인하고 승인해 주세요.',
  WAITING_SEND: '승인된 이메일 초안을 확인하고 발송해 주세요.',
  IN_PROGRESS: '판매자와 대응 중이에요. 답신이 도착했다면 확인해 주세요.',
  WAITING_REFUND: '결제수단에서 실제 환불 여부를 확인해 주세요.',
  RESOLVED: '환불이 확인되었어요. 사건을 종료할 수 있어요.',
  CLOSED: '종료된 사건이에요. 아래에서 처리 기록을 확인할 수 있어요.',
};

const CASE_STAGES = [
  { label: '등록', statuses: ['REGISTERED'], bar: 'bg-slate-500', text: 'text-slate-700' },
  {
    label: '검토',
    statuses: ['ANALYZING', 'NEED_USER_INFO'],
    bar: 'bg-gre-accent',
    text: 'text-gre-accent',
  },
  {
    label: '대응',
    statuses: ['WAITING_APPROVAL', 'WAITING_SEND', 'IN_PROGRESS'],
    bar: 'bg-violet-500',
    text: 'text-violet-800',
  },
  { label: '환불 확인', statuses: ['WAITING_REFUND'], bar: 'bg-amber-500', text: 'text-amber-800' },
  { label: '완료', statuses: ['RESOLVED', 'CLOSED'], bar: 'bg-emerald-500', text: 'text-emerald-800' },
];

export default function CaseStatusActionBar({ caseId, status, nextAction, emailDrafts = [] }) {
  const currentStage = CASE_STAGES.findIndex((stage) => stage.statuses.includes(status));
  const tone = CASE_STAGES[currentStage];
  const latestDraft = emailDrafts.reduce((latest, draft) => (
    !latest || BigInt(draft.id) > BigInt(latest.id) ? draft : latest
  ), null);

  return (
    <section aria-label="사건 업무 상태 및 작업"
      className="gre-card mb-6 bg-gre-selection">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="gre-section-title">업무 진행 상태</h2>
      </div>
      <div className="overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:outline-gre-accent"
        tabIndex={0} role="region" aria-label="전체 업무 단계, 가로로 스크롤할 수 있어요">
        <ol className="grid min-w-[560px] grid-cols-5 gap-2" aria-label="사건 진행 단계">
          {CASE_STAGES.map((stage, index) => {
            const isCurrent = index === currentStage;
            const isReached = index <= currentStage;
            return (
              <li key={stage.label} aria-current={isCurrent ? 'step' : undefined}
                className="min-w-0">
                <span aria-hidden="true"
                  className={`block h-3 rounded-sm ${isReached ? tone.bar : 'bg-gre-border'}`} />
                <p className={`mt-3 font-semibold ${isReached ? tone.text : 'text-gre-muted'}`}>
                  {stage.label}
                </p>
                <p className={`mt-1 min-h-7 ${isCurrent ? tone.text : 'text-gre-muted'}`}>
                  {isCurrent ? (['RESOLVED', 'CLOSED'].includes(status) ? '완료' : '진행 중') : ''}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="mt-4 border-t border-gre-border pt-4">
        {[1, 2].includes(currentStage) && (
          <p className="mb-2 text-base text-gre-muted">
            검토에서는 추가 정보를 확인하고, 대응에서는 초안 승인·발송과 판매자 답신을 확인합니다. 필요에 따라 두 단계를 오가며 진행합니다.
          </p>
        )}
        <p className="leading-7">
          {STATUS_GUIDANCE[status] ?? '아래에서 사건의 진행 상황을 확인하세요.'}
        </p>
      </div>
      {status === 'NEED_USER_INFO' && (
        <Link className="gre-button gre-button-primary mt-4" href="#case-additional-info">
          추가 정보 답변하기
        </Link>
      )}
      {latestDraft && (
        <Link className="gre-button gre-button-primary mt-4" href={{
          pathname: '/cases/detail/email-draft',
          query: { draftId: String(latestDraft.id) },
        }}>
          이메일 초안 확인하기
        </Link>
      )}
      <CaseLifecycleActions caseId={caseId} status={status} nextAction={nextAction} />

    </section>
  );
}
