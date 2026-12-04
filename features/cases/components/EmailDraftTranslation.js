import { useId } from 'react';

export default function EmailDraftTranslation({ subject, body, preview, onTranslate, onToggle }) {
  const previewId = useId();
  const currentPreview = preview?.subject === subject && preview?.body === body ? preview : null;
  const translation = currentPreview?.translation;
  const isLoading = Boolean(currentPreview?.isLoading);
  const isVisible = Boolean(currentPreview?.isOpen);

  function handleTranslation() {
    if (isVisible || translation) {
      onToggle(subject, body, !isVisible);
    } else {
      onTranslate(subject, body);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        {currentPreview?.error && (
          <p role="alert" className="text-xs text-red-700">{currentPreview.error}</p>
        )}
        <span role="status" className="sr-only">{isLoading ? '한국어 번역 중' : ''}</span>
        <button type="button" onClick={handleTranslation}
          aria-controls={previewId} aria-expanded={isVisible}
          disabled={isLoading || !subject?.trim() || !body?.trim()}
          className="rounded-md border border-gre-border px-2.5 py-1.5 text-xs font-medium
            text-gre-muted hover:bg-gre-canvas hover:text-gre-text focus-visible:outline-2
            focus-visible:outline-gre-accent disabled:opacity-50">
          {isLoading ? '번역 중…' : isVisible ? '한국어 번역 접기' : '한국어 번역 보기'}
        </button>
      </div>
      <div id={previewId} hidden={!isVisible}>
        {isVisible && (
          <aside aria-label="참고용 한국어 번역" aria-busy={isLoading}
            className="max-h-56 overflow-y-auto wrap-anywhere rounded-md border border-gre-border
              bg-gre-canvas px-3 py-2.5 text-sm leading-relaxed">
            <p className="text-xs text-gre-muted">
              {isLoading ? '새 번역을 불러오는 중…' : '참고용 번역'}
            </p>
            {translation && (
              <>
                <p className="mt-1 font-medium">{translation.subject}</p>
                <p className="mt-2 whitespace-pre-wrap">{translation.body}</p>
              </>
            )}
            {currentPreview.error && (
              <button type="button" className="mt-1 text-xs underline underline-offset-4"
                onClick={() => onTranslate(subject, body, { keepOpen: true })}>
                번역 다시 시도
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
