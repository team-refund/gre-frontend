'use client';

import Image from 'next/image';
import { useState } from 'react';

export default function CaseEvidencePhoto({ caseId, evidence, isDetail = false }) {
  const [isUnavailable, setIsUnavailable] = useState(false);

  if (isUnavailable) {
    return <p role="status" className="rounded-lg bg-gray-100 p-6 text-sm text-gre-muted">
      사진을 불러오지 못했어요.
    </p>;
  }

  return (
    <Image
      src={`/api/cases/${encodeURIComponent(caseId)}/evidences/${evidence.id}/file`}
      alt={evidence.originalFilename || '증빙 사진'}
      width={960}
      height={720}
      unoptimized
      className={`w-full rounded-lg bg-gray-100 object-contain ${isDetail ? 'max-h-[70vh]' : 'h-44'}`}
      onError={() => setIsUnavailable(true)}
    />
  );
}
