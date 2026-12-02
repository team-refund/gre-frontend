'use client';

import { useRef, useState } from 'react';

function getOfficialUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export default function CasePolicyReview({ result }) {
  const dialogRef = useRef(null);
  const [selectedPolicy, setSelectedPolicy] = useState(null);

  function handleOpen(item) {
    setSelectedPolicy(item);
    dialogRef.current.showModal();
  }

  function handleClose() {
    dialogRef.current.close();
  }

  if (result.errorMessage) return <p role="alert">{result.errorMessage}</p>;

  const policies = result.data.items.filter((item) =>
    item.applicability === 'APPLICABLE' || item.applicability === 'UNCERTAIN');
  const officialUrl = getOfficialUrl(selectedPolicy?.officialUrl);

  return (
    <>
      {policies.length === 0 ? (
        <p className="text-sm text-gre-muted">표시할 정책 근거가 없어요.</p>
      ) : (
        <ul className="divide-y divide-gre-border text-sm">
          {policies.map((item, index) => (
            <li key={item.chunkId ?? index}>
              <button type="button" onClick={() => handleOpen(item)}
                className="w-full py-3 text-left font-semibold wrap-anywhere hover:text-gre-accent">
                {item.policyName || '정책 근거'}
                {item.applicability === 'UNCERTAIN' && (
                  <span className="ml-2 text-xs font-normal text-gre-muted">추가 확인 필요</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog ref={dialogRef} aria-labelledby="policy-detail-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) handleClose();
        }}
        className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl
          overflow-y-auto rounded-[15px] border border-gre-border bg-white p-6
          text-gre-text backdrop:bg-black/40">
        <header className="mb-4 flex items-start justify-between gap-4">
          <h2 id="policy-detail-title" className="text-lg font-bold">
            {selectedPolicy?.policyName || '정책 근거'}
          </h2>
          <button type="button" onClick={handleClose} aria-label="정책 근거 상세 닫기"
            className="gre-button shrink-0">×</button>
        </header>
        <p className="mb-3 text-sm font-semibold">
          {selectedPolicy?.applicability === 'UNCERTAIN' ? '추가 확인 필요' : '적용 가능'}
        </p>
        {selectedPolicy?.reason && (
          <section className="text-sm">
            <h3 className="mb-2 font-semibold">요약</h3>
            <p className="whitespace-pre-wrap leading-6">{selectedPolicy.reason}</p>
          </section>
        )}
        {selectedPolicy?.originalTextEn && (
          <section className="mt-5 border-t border-gre-border pt-4">
            <h3 className="mb-2 font-semibold">정책 원문</h3>
            <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6">
              {selectedPolicy.originalTextEn}
            </p>
          </section>
        )}
        {officialUrl && (
          <a className="mt-4 inline-block text-sm underline" href={officialUrl}
            target="_blank" rel="noopener noreferrer">공식 정책 상세 보기 ↗</a>
        )}
      </dialog>
    </>
  );
}
