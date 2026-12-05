import { useEffect, useId, useRef, useState } from 'react';

import { getEmailDraftMessages } from '../api/emailDraftApi';
import { formatTimelineDate } from '../caseTimelineEntries';

export default function EmailDraftHistory({ draftId, revisionId }) {
  const panelId = useId();
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const closeTimer = useRef(null);
  const [isHovered, setHovered] = useState(false);
  const [isPinned, setPinned] = useState(false);
  const isOpen = isHovered || isPinned;
  const [history, setHistory] = useState(null);
  const [hasOpened, setHasOpened] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!hasOpened) return;
    const controller = new AbortController();

    getEmailDraftMessages(draftId, controller.signal)
      .then((messages) => {
        if (!controller.signal.aborted) setHistory({ messages });
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistory({ error: true });
      });

    return () => controller.abort();
  }, [draftId, hasOpened, revisionId, retryCount]);

  useEffect(() => {
    const list = listRef.current;
    if (isOpen && list) list.scrollTop = list.scrollHeight;
  }, [isOpen, history]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function handlePointerEnter(event) {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(closeTimer.current);
    setHasOpened(true);
    setHovered(true);
  }

  function handlePointerLeave(event) {
    if (event.pointerType !== 'mouse') return;
    closeTimer.current = window.setTimeout(() => setHovered(false), 150);
  }

  function closeHistory() {
    window.clearTimeout(closeTimer.current);
    setHovered(false);
    setPinned(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="shrink-0" onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave} onKeyDown={(event) => {
      if (isOpen && event.key === 'Escape') {
        event.preventDefault();
        closeHistory();
      }
    }}>
      <button ref={triggerRef} type="button" aria-expanded={isOpen} aria-controls={panelId}
        onClick={() => {
          if (isPinned) closeHistory();
          else {
            setHasOpened(true);
            setPinned(true);
          }
        }}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium
          text-gre-muted hover:text-gre-accent
          aria-expanded:text-gre-accent
          focus-visible:outline-2 focus-visible:outline-gre-accent">
        다듬기 내역
      </button>
      <section id={panelId} aria-hidden={!isOpen} inert={!isOpen} aria-label="이메일 다듬기 내역"
        className={`absolute inset-x-2 top-full z-30 -mt-1 rounded-xl border border-gre-border
          bg-gre-canvas p-3 text-sm shadow-lg transition-[opacity,translate,visibility]
          duration-[160ms] ease-out motion-reduce:transition-none ${isOpen
            ? 'visible translate-y-0 opacity-100'
            : 'invisible pointer-events-none -translate-y-1 opacity-0'}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-semibold">다듬기 내역</h3>
          <button type="button" onClick={closeHistory}
            className="rounded px-2 py-1 text-xs text-gre-muted hover:text-gre-text
              focus-visible:outline-2 focus-visible:outline-gre-accent">
            닫기
          </button>
        </div>
        <div ref={listRef} className="max-h-[min(18rem,40dvh)] overflow-y-auto overscroll-contain">
          {!history && <p role="status">다듬기 내역을 불러오는 중이에요.</p>}
          {history?.error && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert">다듬기 내역을 불러오지 못했어요.</p>
              <button type="button"
                onClick={() => { setHistory(null); setRetryCount((count) => count + 1); }}
                className="rounded px-2 py-1 text-xs text-gre-accent hover:underline
                  focus-visible:outline-2 focus-visible:outline-gre-accent">
                다시 시도
              </button>
            </div>
          )}
          {history?.messages?.length === 0 && <p>아직 다듬기 내역이 없어요.</p>}
          {history?.messages?.length > 0 && (
            <ol className="grid gap-3 p-1">
              {history.messages.map((message) => {
                const isUser = message.role === 'USER';
                return (
                  <li key={message.id}
                    className={`w-fit max-w-[90%] rounded-lg px-3 py-2 ${isUser
                      ? 'justify-self-end bg-gre-accent/15'
                      : 'border border-gre-border bg-gre-border/55'}`}>
                    <div className="flex flex-wrap gap-x-2 text-xs text-gre-muted">
                      <span className="font-semibold">{isUser ? '나' : 'AI'}</span>
                      <time dateTime={message.createdAt}>{formatTimelineDate(message.createdAt)}</time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{message.content}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}
