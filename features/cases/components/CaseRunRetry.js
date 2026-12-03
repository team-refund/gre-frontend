'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { retryCaseRun } from '../api/caseRunApi';
import CaseRunEvents from './CaseRunEvents';

export default function CaseRunRetry({ runId }) {
  const router = useRouter();
  const pendingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedRun, setAcceptedRun] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleRetry() {
    if (pendingRef.current || acceptedRun) return;
    pendingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      const result = await retryCaseRun(runId);
      setAcceptedRun(result);
      router.refresh();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, '재시작을 요청하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      router.refresh();
    } finally {
      pendingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-2">
      {acceptedRun ? (
        <>
          <p role="status">재시작 요청이 접수됐어요. 실행 상태를 갱신합니다.</p>
          {['PENDING', 'PROCESSING'].includes(acceptedRun.status) && (
            <CaseRunEvents runId={acceptedRun.runId} />
          )}
        </>
      ) : (
        <button type="button" className="gre-button size-10 px-0"
          aria-label={isSubmitting ? 'AI 재시작 요청 중' : 'AI 재시작'}
          title="AI 재시작" disabled={isSubmitting} onClick={handleRetry}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
            <path d="M3 4v6h6M3.7 10a8 8 0 1 1 1.8 7.5" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      {errorMessage && <p role="alert" className="text-red-700">{errorMessage}</p>}
    </div>
  );
}
