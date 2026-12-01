'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function CaseEvidenceDialog({ caseId, children }) {
  const dialogRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function handleClose() {
    router.replace(`/cases/detail/evidence?id=${encodeURIComponent(caseId)}`, { scroll: false });
  }

  function handleBackdropClick(event) {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      handleClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="evidence-dialog-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-2xl bg-white p-5 text-gre-text shadow-xl backdrop:bg-black/60"
      onCancel={(event) => { event.preventDefault(); handleClose(); }}
      onClick={handleBackdropClick}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="evidence-dialog-title" className="text-lg font-semibold">증빙 상세</h2>
        <button type="button" onClick={handleClose}
          className="rounded-lg border border-gre-border px-3 py-2 text-sm">
          닫기
        </button>
      </div>
      {children}
    </dialog>
  );
}
