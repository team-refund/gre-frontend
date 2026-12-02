'use client';

import { useEffect, useRef, useState } from 'react';
import { ConceptCard } from '@/components/ui/ConceptLayout';
import { HttpError } from '@/lib/api/httpError';

const SAVED_PREVIEW_KEY = 'gre.email-draft-preview';

const DRAFT_STATUS = {
  generated: '최초 초안 생성 완료',
  revised: 'AI 수정 완료',
  clarification: '수정 지시 확인 필요',
  unchanged: '변경 없음',
  restored: '저장한 초안 불러옴',
  edited: '저장되지 않은 변경',
  saved: '이 브라우저에 저장됨',
};

function previewError(error, fallback) {
  if (error.status === 401) return '마이페이지에서 로그인한 뒤 다시 열어 주세요.';
  if (error.status === 404) return '백엔드를 이메일 초안 미리보기 프로필로 실행해 주세요.';
  return error.response?.data?.message || fallback;
}

async function streamDraft(revision, onSummary) {
  const response = await fetch('/api/email-drafts/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: revision ? JSON.stringify(revision) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new HttpError({ status: response.status, data });
  }
  if (response.headers.get('content-type')?.includes('application/json')) {
    return response.json();
  }
  if (!response.body) throw new Error('초안 수정 응답이 비어 있어요.');

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  let output = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      pending += done ? '\n' : value;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'completed') return event.draft;
        if (event.type === 'error') throw new Error(event.message);
        if (event.type === 'delta') {
          output += event.text;
          // Match complete JSON characters, so a split escape can wait for the next chunk.
          const summary = output.match(/[,{]\s*"summary"\s*:\s*"((?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*)/);
          if (summary) onSummary(JSON.parse('"' + summary[1] + '"'));
        }
      }
      if (done) throw new Error('초안 수정 완료를 확인하지 못했어요.');
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export default function GeneratedDraftFields() {
  const request = useRef(null);
  const [draft, setDraft] = useState(null);
  const [instructions, setInstructions] = useState('');
  const [lastInstructions, setLastInstructions] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [error, setError] = useState('');
  const [draftStatus, setDraftStatus] = useState(DRAFT_STATUS.generated);
  const [isRevising, setIsRevising] = useState(false);

  const isWorking = isRevising || !draft;
  const statusLabel = isRevising
    ? 'AI 수정 중'
    : draft ? draftStatus : '초안 최초 생성 중';
  const canSave = Boolean(draft?.subject.trim() && draft?.body.trim()) && !isRevising;

  useEffect(() => {
    let active = true;
    if (!request.current) {
      request.current = Promise.resolve().then(() => {
        try {
          const saved = JSON.parse(window.localStorage.getItem(SAVED_PREVIEW_KEY));
          if (saved && typeof saved.subject === 'string' && typeof saved.body === 'string') {
            return { data: saved, restored: true };
          }
        } catch {
          // A missing or unreadable saved preview can be regenerated.
        }
        return streamDraft(null, setAssistantMessage).then((data) => ({ data }));
      });
    }
    request.current.then(
      ({ data, restored }) => {
        if (active) {
          setDraft(data);
          if (!restored) setAssistantMessage(data.summary || '초안을 생성했습니다.');
          setDraftStatus(restored ? DRAFT_STATUS.restored : DRAFT_STATUS.generated);
        }
      },
      (failure) => { if (active) setError(previewError(failure, '초안 생성에 실패했어요.')); },
    );
    return () => { active = false; };
  }, []);

  function handleDraftChange(event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
    setDraftStatus(DRAFT_STATUS.edited);
  }

  function saveDraft() {
    if (!canSave) return;
    setError('');
    try {
      window.localStorage.setItem(SAVED_PREVIEW_KEY, JSON.stringify(draft));
      setDraftStatus(DRAFT_STATUS.saved);
    } catch {
      setError('테스트 초안을 브라우저에 저장하지 못했어요.');
    }
  }

  function handleInstructionsKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing
        || event.nativeEvent.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat && instructions.trim() && draft && !isRevising) {
      event.currentTarget.form.requestSubmit();
    }
  }

  async function reviseDraft(event) {
    event.preventDefault();
    const text = instructions.trim();
    if (!draft || !text || isRevising) return;
    setIsRevising(true);
    setError('');
    try {
      setLastInstructions(text);
      setAssistantMessage('');
      const data = await streamDraft(
        { currentSubject: draft.subject, currentBody: draft.body, instructions: text },
        setAssistantMessage,
      );
      if (data.clarificationRequired) {
        setDraftStatus(DRAFT_STATUS.clarification);
        setAssistantMessage(data.summary || '어떤 부분을 어떻게 수정할지 다시 알려 주세요.');
      } else if (data.subject !== draft.subject || data.body !== draft.body) {
        setDraft(data);
        setDraftStatus(DRAFT_STATUS.revised);
        setAssistantMessage(data.summary || '초안을 수정했습니다.');
      } else {
        setDraftStatus(DRAFT_STATUS.unchanged);
        setAssistantMessage('제목과 본문에 반영할 변경이 없어요.');
      }
      setInstructions('');
    } catch (failure) {
      setAssistantMessage('');
      setError(previewError(failure, failure instanceof HttpError ? '초안 수정에 실패했어요.' : failure.message));
    } finally {
      setIsRevising(false);
    }
  }

  return (
    <div className="grid items-start gap-6 @4xl:grid-cols-[0.85fr_1.15fr]">
      <ConceptCard title="AI와 이메일 다듬기">
        <p className="text-sm text-gre-muted">샘플 초안에 수정 지시를 반영합니다.</p>
        {lastInstructions && (
          <>
            <div className="mt-4 rounded-xl bg-gre-canvas p-4 text-sm">
              <p className="mb-2 text-xs text-gre-muted">나</p>
              <p className="whitespace-pre-wrap">{lastInstructions}</p>
            </div>
          </>
        )}
        {assistantMessage && (
          <div className="mt-3 rounded-xl bg-gre-selection p-4 text-sm"
            aria-live={isWorking ? 'off' : 'polite'}>
            <p className="mb-2 text-xs font-semibold text-gre-accent">GRE 작성 AI</p>
            <p className="whitespace-pre-wrap">{assistantMessage}</p>
          </div>
        )}
        <form onSubmit={reviseDraft}>
          <label className="gre-label mt-4">수정할 내용을 입력하세요.
            <textarea className="gre-field min-h-24"
              placeholder="예: 환불과 반품 라벨 요청은 유지하고 두 번째 문단을 줄여줘"
              value={instructions} onChange={(event) => setInstructions(event.target.value)}
              onKeyDown={handleInstructionsKeyDown}
              disabled={!draft || isRevising} maxLength={2000} required />
          </label>
          <button type="submit" className="gre-button gre-button-primary mt-3"
            disabled={!draft || !instructions.trim() || isRevising}>
            {isRevising ? '초안 수정 중…' : '수정 요청 보내기 ↑'}
          </button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm">{error}</p>}
      </ConceptCard>
      <ConceptCard title="최신 영문 이메일">
        <p role="status" aria-atomic="true" className="mb-3 flex min-h-6 items-center gap-2 text-sm text-gre-muted">
          {!error && (
            <>
              <span aria-hidden="true" className="text-gre-accent">
                {isWorking ? '⏳' : /확인 필요|변경 없음|저장되지 않은/.test(statusLabel) ? '!' : '✓'}
              </span>
              {statusLabel}
            </>
          )}
        </p>
        <label className="gre-label">받는 사람
          <input className="gre-field" type="email" value={draft?.recipientEmail ?? ''} readOnly />
        </label>
        <label className="gre-label mt-4">제목
          <input className="gre-field" lang="en" name="subject" maxLength={255}
            disabled={!draft || isRevising} value={draft?.subject ?? ''} onChange={handleDraftChange} />
        </label>
        <label className="gre-label mt-4">본문
          <textarea className="gre-field" lang="en" rows={9} name="body" maxLength={20000}
            disabled={!draft || isRevising} value={draft?.body ?? ''} onChange={handleDraftChange} />
        </label>
        <div className="mt-4">
          <button type="button" className="gre-button" disabled={!canSave}
            onClick={saveDraft}>초안 저장</button>
        </div>
      </ConceptCard>
    </div>
  );
}
