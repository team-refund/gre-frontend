'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';

export default function DeleteConfirmationDialog({ title, description, errorMessage, onDelete, children }) {
  const dialogRef = useRef(null);
  const pendingRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [isDeleting, setIsDeleting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  function open() {
    setError('');
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
  }

  async function confirmDelete() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setIsDeleting(true);
    setError('');
    try {
      await onDelete();
      close();
    } catch (failure) {
      setError(getApiErrorMessage(failure, errorMessage));
    } finally {
      pendingRef.current = false;
      setIsDeleting(false);
    }
  }

  return (
    <>
      {children(open)}
      {!isOpen && error && <span role="alert" className="text-sm text-red-700">{error}</span>}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-xl
          border border-gre-border bg-white p-0 text-gre-text shadow-xl backdrop:bg-black/40"
        onCancel={(event) => { event.preventDefault(); close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="p-5">
          <h2 id={titleId} className="text-base font-semibold">{title}</h2>
          {description && <p id={descriptionId} className="mt-2 wrap-anywhere text-sm text-gre-muted">
            {description}
          </p>}
          {isOpen && error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" autoFocus className="gre-button"
              onClick={close}>취소</button>
            <button type="button" disabled={isDeleting} onClick={confirmDelete}
              className="gre-button border-red-700 bg-red-700 text-white hover:bg-red-800">
              {isDeleting ? '삭제 중…' : '삭제'}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
