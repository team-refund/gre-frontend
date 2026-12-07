'use client';

import { useRouter } from 'next/navigation';

import DeleteConfirmationDialog from '@/components/ui/DeleteConfirmationDialog';

import { deleteCase } from '../api/caseDeletionApi';

export default function CaseDeleteButton({ caseId, title, redirectTo }) {
  const router = useRouter();

  async function handleDelete() {
    await deleteCase(caseId);
    if (redirectTo) router.replace(redirectTo);
    router.refresh();
  }

  return (
    <DeleteConfirmationDialog
      title="사건을 삭제할까요?"
      description={`‘${title}’ 사건과 관련 자료가 삭제됩니다.`}
      errorMessage="사건을 삭제하지 못했어요. 다시 시도해 주세요."
      onDelete={handleDelete}
    >
      {(open) => (
        <button type="button" className="gre-button size-10 px-0 text-red-700"
          aria-label={`${title} 사건 삭제`} aria-haspopup="dialog" title="사건 삭제" onClick={open}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5">
            <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6m4-6v6"
              stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </DeleteConfirmationDialog>
  );
}
