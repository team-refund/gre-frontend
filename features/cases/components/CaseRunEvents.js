'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import CaseRunErrorNotice from './CaseRunErrorNotice';

const AGENT_CARDS = [
  { id: 'orchestrator', label: 'GRE' },
  { id: 'image-analysis', label: '사진 분석 Agent' },
  { id: 'case-review', label: '사건 분석 Agent' },
  { id: 'policy-review', label: '정책 분석 Agent' },
  { id: 'email-draft', label: '이메일 초안 Agent' },
];

export default function CaseRunEvents(props) {
  return <RunEventStream key={props.runId} {...props} />;
}

function RunEventStream({ runId, initialStatus = 'PENDING', initialSteps = [] }) {
  const router = useRouter();
  const [isDisconnected, setIsDisconnected] = useState(false);
  const [snapshot, setSnapshot] = useState(null);
  const [progressMessage, setProgressMessage] = useState(null);

  useEffect(() => {
    if (!['PENDING', 'PROCESSING'].includes(initialStatus)) return;
    const source = new EventSource(`/api/orchestrator-runs/${encodeURIComponent(runId)}/events`);
    source.onopen = () => setIsDisconnected(false);
    source.onerror = () => {
      setIsDisconnected(true);
      setProgressMessage(null);
    };
    source.addEventListener('run-progress', (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (typeof payload?.message === 'string') {
          setProgressMessage(payload.message);
        }
      } catch {
        // 잘못된 진행 메시지는 무시하고 상태 이벤트는 계속 수신한다.
      }
    });
    source.addEventListener('run-updated', (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (String(payload.runId) !== String(runId)) return;
        setSnapshot((previous) => ({
          ...payload,
          steps: payload.status === 'COMPLETED' && !payload.steps?.length
            ? previous?.steps : payload.steps,
        }));
        if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(payload.status)) {
          setProgressMessage(null);
          source.close();
          router.refresh();
        }
        setIsDisconnected(false);
      } catch {
        setIsDisconnected(true);
      }
    });
    return () => source.close();
  }, [runId, router, initialStatus]);

  useEffect(() => {
    if (!isDisconnected) return undefined;
    router.refresh();
    const timer = window.setInterval(() => router.refresh(), 4000);
    return () => window.clearInterval(timer);
  }, [isDisconnected, router]);

  const isInitialTerminal = !['PENDING', 'PROCESSING'].includes(initialStatus);
  const steps = (isInitialTerminal || isDisconnected ? initialSteps : snapshot?.steps)
    ?? initialSteps ?? [];
  const status = isInitialTerminal || isDisconnected ? initialStatus : snapshot?.status ?? initialStatus;
  const activeMessage = !isDisconnected && ['PENDING', 'PROCESSING'].includes(status)
    ? progressMessage ?? (status === 'PROCESSING' ? '사건 분석을 진행하고 있어요.' : null)
    : null;
  const stepStatuses = {
    PENDING: '대기 중',
    PROCESSING: '진행 중',
    COMPLETED: '완료',
    FAILED: '실패',
    CANCELLED: '취소됨',
  };
  return (
    <>
        <ul aria-label="AI 실행 단계" className="grid grid-cols-[repeat(4,minmax(7.5rem,1fr))] gap-x-2 gap-y-7 overflow-x-auto pb-2">
          {AGENT_CARDS.map(({ id, label }) => {
            const isOrchestrator = id === 'orchestrator';
            const matches = steps.filter((step) =>
              id === 'image-analysis' ? step.stepId.startsWith('image-analysis-') : step.stepId === id);
            const step = matches.findLast((item) => item.status === 'PROCESSING')
              ?? matches.findLast((item) => item.status === 'FAILED') ?? matches.at(-1);
            const stepStatus = step?.status ?? (['PENDING', 'PROCESSING'].includes(status) ? 'PENDING' : null);
            const isProcessing = stepStatus === 'PROCESSING';
            return (
              <li key={id} className={`relative min-w-0 rounded-lg border p-4 text-sm leading-snug
                ${isOrchestrator ? 'col-span-4 text-center' : ''} ${
                isProcessing ? 'border-gre-accent bg-gre-selection' : 'border-gre-border bg-white'
              }`}>
                {!isOrchestrator && isProcessing && (
                  <svg aria-hidden="true" viewBox="0 0 16 28" fill="none"
                    className="pointer-events-none absolute bottom-full left-1/2 h-7 w-4 -translate-x-1/2 text-gre-accent">
                    <path d="M8 0v25m-4-5 4 5 4-5" stroke="currentColor" strokeWidth="2"
                      strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                {isOrchestrator ? (
                  <p className="flex items-start justify-center gap-1.5 font-gre-logo text-4xl leading-none font-bold tracking-tight text-gre-accent">
                    {label}
                    <span aria-hidden="true" className="size-2 rounded-full bg-gre-brand-dot" />
                  </p>
                ) : <p className="font-semibold wrap-anywhere">{label}</p>}
                <p className={`mt-1 flex items-center gap-1.5 text-xs text-gre-muted ${
                  isOrchestrator ? 'justify-center' : ''
                }`}>
                  {isProcessing && (
                    <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2 border-gre-accent border-r-transparent motion-safe:animate-spin" />
                  )}
                  {stepStatus === null ? '미실행' : stepStatuses[stepStatus] ?? '상태 확인 필요'}
                </p>
                {step?.summary && (
                  <p className="mt-1 text-xs wrap-anywhere text-gre-muted">{step.summary}</p>
                )}
              </li>
            );
          })}
        </ul>
      {activeMessage && (
        <p role="status" className="text-sm text-gre-muted">
          {activeMessage}
        </p>
      )}
      {isDisconnected && (
        <p role="status" className="text-gre-muted">
          실시간 연결을 확인하고 있어요. 연결이 복구되면 상태를 다시 조회합니다.
        </p>
      )}
      {status === 'FAILED' && (
        <CaseRunErrorNotice>
          AI 실행에 실패했어요. 최신 실행 상태를 확인해 주세요.
        </CaseRunErrorNotice>
      )}
      {status === 'CANCELLED' && <p role="status">새 요청으로 대체되어 실행이 취소됐어요.</p>}
    </>
  );
}
