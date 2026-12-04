import { ConceptBadge } from '@/components/ui/ConceptLayout';

const STEP_LABELS = {
  ORCHESTRATOR: '지휘자 · 검토 계획 및 결과 종합',
  ORCHESTRATOR_DECISION: '지휘자 · 다음 행동 판단',
  EVIDENCE_ANALYSIS: '사진 분석 AI · 첨부 증빙 검토',
  CASE_REVIEW: '사건 검토 AI · 사건·이메일·증빙 정보 검토',
  POLICY_REVIEW: '정책 검토 · 환불 정책 검색 및 근거 정리',
  EMAIL_DRAFT: '이메일 초안 AI · 판매자에게 보낼 초안 작성',
};

const STATUS_LABELS = {
  PENDING: '대기 중',
  PROCESSING: '처리 중',
  COMPLETED: '완료',
  FAILED: '실패',
  CANCELLED: '취소됨',
};

const LEGACY_STEP_TYPES = {
  orchestrator: 'ORCHESTRATOR',
  'orchestrator-decision': 'ORCHESTRATOR_DECISION',
  'case-review': 'CASE_REVIEW',
  'policy-review': 'POLICY_REVIEW',
};

function StepBranch({ step, steps, ancestors = [] }) {
  const visited = [...ancestors, step.stepId];
  const children = steps.filter((item) =>
    item.parentStepId === step.stepId && !visited.includes(item.stepId));
  const type = step.agentOrTool ?? LEGACY_STEP_TYPES[step.stepId];
  const label = Object.hasOwn(STEP_LABELS, type) ? STEP_LABELS[type] : step.label;

  return (
    <li>
      <p className="font-semibold">{label}</p>
      <ConceptBadge tone={step.status === 'COMPLETED' ? 'success' : 'neutral'}>
        {Object.hasOwn(STATUS_LABELS, step.status) ? STATUS_LABELS[step.status] : '상태 확인 필요'}
      </ConceptBadge>
      {step.summary && (
        <div className="mt-1">
          {!step.parentStepId && <p className="font-medium">행동 요약</p>}
          <p className="whitespace-pre-wrap wrap-anywhere">{step.summary}</p>
        </div>
      )}
      {children.length > 0 && (
        <ul className="mt-3 space-y-3 border-l border-gre-border pl-4">
          {children.map((child) => (
            <StepBranch key={child.stepId} step={child} steps={steps} ancestors={visited} />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function CaseRunSteps({ steps }) {
  const stepIds = new Set(steps.map((step) => step.stepId));
  const roots = steps.filter((step) => !step.parentStepId || !stepIds.has(step.parentStepId));

  return (
    <ul className="space-y-3 pt-2" aria-label="지휘자와 하위 작업 진행">
      {roots.map((step) => <StepBranch key={step.stepId} step={step} steps={steps} />)}
    </ul>
  );
}
