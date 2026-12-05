'use client';

import Image from 'next/image';
import { useState } from 'react';

export default function CaseEvidencePhoto({ caseId, evidence, isDetail = false, showLoading = false }) {
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const isLoading = showLoading && !isLoaded;

  if (isUnavailable) {
    return <p role="status" className="rounded-lg bg-gray-100 p-6 text-sm text-gre-muted">
      사진을 불러오지 못했어요.
    </p>;
  }

  return (
    <div className={showLoading ? 'relative' : 'contents'}>
      {isLoading && (
        <p role="status" className="absolute inset-0 flex items-center justify-center gap-2
          rounded-lg bg-gre-canvas text-sm text-gre-muted">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2 border-gre-accent
            border-r-transparent motion-safe:animate-spin" />
          사진 불러오는 중…
        </p>
      )}
      <Image
        src={`/api/cases/${encodeURIComponent(caseId)}/evidences/${evidence.id}/file`}
        alt={evidence.filename || '증빙 사진'}
        width={960}
        height={720}
        unoptimized
        className={`w-full rounded-lg bg-gray-100 object-contain
          ${showLoading ? 'max-h-[62dvh]' : isDetail ? 'max-h-[70vh]' : 'h-44'}
          ${isLoading ? 'invisible min-h-32' : ''}`}
        onLoad={showLoading ? () => setIsLoaded(true) : undefined}
        onError={() => setIsUnavailable(true)}
      />
    </div>
  );
}
