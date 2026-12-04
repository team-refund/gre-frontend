'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { deleteCase } from '../api/caseDeletionApi';

export default function CaseDeleteButton({ caseId, title, redirectTo }) {
  const router = useRouter();
  const pendingRef = useRef(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  async function handleDelete() {
    if (pendingRef.current) return;
    if (!isConfirming) {
      setIsConfirming(true);
      setErrorMessage('');
      return;
    }
    pendingRef.current = true;
    setIsDeleting(true);
    setErrorMessage('');
    try {
      await deleteCase(caseId);
      if (redirectTo) router.replace(redirectTo);
      router.refresh();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, '사건을 삭제하지 못했어요. 목록을 확인한 후 다시 시도해 주세요.'));
      router.refresh();
      setIsConfirming(false);
    } finally {
      pendingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <div onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setIsConfirming(false);
    }}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button"
          className={`gre-button size-10 px-0 ${isConfirming
            ? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
            : 'text-red-700'}`}
          disabled={isDeleting}
          aria-label={`${title} 사건 ${isDeleting ? '삭제 중' : isConfirming ? '삭제 확인, 한 번 더 누르면 삭제됩니다' : '삭제'}`}
          aria-pressed={isConfirming}
          title={isConfirming ? '한 번 더 누르면 삭제됩니다' : '사건 삭제'}
          onClick={handleDelete}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
            <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6m4-6v6"
              stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {isConfirming && <p role="status" className="sr-only">
        한 번 더 누르면 사건과 관련 자료가 삭제됩니다. 다른 곳을 누르면 취소됩니다.
      </p>}
      {errorMessage && <p role="alert" className="mt-2 max-w-64 text-sm text-red-700">{errorMessage}</p>}
    </div>
  );
}
