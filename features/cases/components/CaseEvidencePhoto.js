'use client';

import Image from 'next/image';
import { useState } from 'react';

export default function CaseEvidencePhoto({ caseId, evidence, isDetail = false, thumbnail = false }) {
  const [isUnavailable, setIsUnavailable] = useState(false);

  if (thumbnail && (isUnavailable || !evidence.contentType?.startsWith('image/'))) {
    return (
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-md
        border border-gre-border bg-gre-canvas text-gre-muted">
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor"
          strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className="size-4">
          <path d="M5 2.5h6l4 4v11H5z M11 2.5v4h4 M7.5 10h5 M7.5 13h5" />
        </svg>
      </span>
    );
  }

  if (isUnavailable) {
    return <p role="status" className="rounded-lg bg-gray-100 p-6 text-sm text-gre-muted">
      사진을 불러오지 못했어요.
    </p>;
  }

  return (
    <Image
      src={`/api/cases/${encodeURIComponent(caseId)}/evidences/${evidence.id}/file`}
      alt={thumbnail ? '' : evidence.filename || '증빙 사진'}
      width={thumbnail ? 32 : 960}
      height={thumbnail ? 32 : 720}
      unoptimized
      className={thumbnail
        ? 'size-7 shrink-0 rounded-md border border-gre-border bg-gre-canvas object-cover'
        : `w-full rounded-lg bg-gray-100 ${isDetail ? 'max-h-[70vh] object-contain' : 'h-36 object-cover'}`}
      onError={() => setIsUnavailable(true)}
    />
  );
}
