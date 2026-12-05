import { useEffect, useRef, useState } from 'react';

import { translateEmailDraft } from '../api/emailDraftApi';

export function useEmailDraftTranslation(draftId) {
  const activeRequest = useRef(null);
  const openSource = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  function isTranslationOpen(subject, body) {
    const source = openSource.current;
    return source !== null && source.subject === subject && source.body === body;
  }

  function setTranslationOpen(subject, body, isOpen) {
    openSource.current = isOpen ? { subject, body } : null;
    setPreview((current) => ({ ...current, isOpen }));
  }

  async function requestTranslation(subject, body, { keepOpen = false } = {}) {
    if (!subject?.trim() || !body?.trim()) return;

    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    openSource.current = keepOpen ? { subject, body } : null;
    setPreview((current) => ({
      subject,
      body,
      isOpen: keepOpen,
      isLoading: true,
      translation: keepOpen ? current?.translation : undefined,
    }));

    try {
      const translation = await translateEmailDraft(draftId, { subject, body }, controller.signal);
      if (controller.signal.aborted) return;
      if (typeof translation?.subject !== 'string' || typeof translation?.body !== 'string') {
        throw new Error('Invalid translation response');
      }
      openSource.current = { subject, body };
      setPreview({ subject, body, translation, isOpen: true });
    } catch {
      if (!controller.signal.aborted) {
        setPreview({
          subject,
          body,
          isOpen: keepOpen,
          error: '번역을 불러오지 못했어요. 다시 시도해 주세요.',
        });
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  return { preview, requestTranslation, isTranslationOpen, setTranslationOpen };
}
