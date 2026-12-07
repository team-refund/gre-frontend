import Image from 'next/image';
import { useState } from 'react';

export default function EmailDraftAttachmentPhoto({ caseId, evidenceId, filename }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);

  if (isUnavailable) {
    return (
      <p role="status" className="rounded-lg bg-gre-canvas p-6 text-sm text-gre-muted">
        사진을 불러오지 못했어요.
      </p>
    );
  }

  return (
    <div className="relative">
      <div aria-hidden={isLoaded}
        className={`pointer-events-none absolute inset-0 flex items-center justify-center rounded-lg
          bg-gre-canvas transition-opacity duration-200 ease-out motion-reduce:transition-none
          ${isLoaded ? 'opacity-0' : 'opacity-100'}`}>
        {!isLoaded && (
          <p role="status" className="flex items-center gap-2 text-sm text-gre-muted">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2
              border-gre-accent border-r-transparent motion-safe:animate-spin" />
            사진 불러오는 중…
          </p>
        )}
      </div>
      <Image
        src={`/api/cases/${encodeURIComponent(caseId)}/evidences/${encodeURIComponent(evidenceId)}/file`}
        alt={filename || '증빙 사진'}
        width={960}
        height={720}
        unoptimized
        className={`min-h-32 max-h-[62dvh] w-full rounded-lg bg-gre-canvas object-contain
          transition-opacity duration-200 ease-out motion-reduce:transition-none
          ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden={!isLoaded}
        onLoad={() => setIsLoaded(true)}
        onError={() => setIsUnavailable(true)}
      />
    </div>
  );
}
