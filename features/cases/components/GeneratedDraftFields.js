'use client';

import { useEffect, useRef, useState } from 'react';
import { ConceptCard } from '@/components/ui/ConceptLayout';
import { httpClient } from '@/lib/api/httpClient';

function previewError(error, fallback) {
  if (error.status === 401) return '마이페이지에서 로그인한 뒤 다시 열어 주세요.';
  if (error.status === 404) return '백엔드를 이메일 초안 미리보기 프로필로 실행해 주세요.';
  return error.response?.data?.message || fallback;
}

export default function GeneratedDraftFields() {
  const request = useRef(null);
  const [draft, setDraft] = useState(null);
  const [instructions, setInstructions] = useState('');
  const [lastInstructions, setLastInstructions] = useState('');
  const [error, setError] = useState('');
  const [isRevising, setIsRevising] = useState(false);

  useEffect(() => {
    let active = true;
    request.current ??= httpClient('/api/email-drafts/preview', { method: 'POST' });
    request.current.then(
      ({ data }) => { if (active) setDraft(data); },
      (failure) => { if (active) setError(previewError(failure, '초안 생성에 실패했어요.')); },
    );
    return () => { active = false; };
  }, []);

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
      const { data } = await httpClient('/api/email-drafts/preview', {
        method: 'POST',
        data: { currentSubject: draft.subject, currentBody: draft.body, instructions: text },
      });
      setDraft(data);
      setLastInstructions(text);
      setInstructions('');
    } catch (failure) {
      setError(previewError(failure, '초안 수정에 실패했어요.'));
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
            <div className="mt-3 rounded-xl bg-gre-selection p-4 text-sm" role="status">
              <p className="mb-2 text-xs font-semibold text-gre-accent">GRE 작성 AI</p>
              {draft.summary || '초안을 수정했습니다.'}
            </div>
          </>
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
        {draft && !isRevising && !error && (
          <p role="status" className="mb-3 text-sm">
            {lastInstructions ? 'AI 수정이 완료됐어요.' : '초안 생성이 완료됐어요.'}
          </p>
        )}
        {!draft && !error && <p role="status" className="mb-3 text-sm">초안을 생성하고 있어요.</p>}
        <label className="gre-label">받는 사람
          <input className="gre-field" type="email" value={draft?.recipientEmail ?? ''} readOnly />
        </label>
        <label className="gre-label mt-4">제목
          <input className="gre-field" lang="en" value={draft?.subject ?? ''} readOnly />
        </label>
        <label className="gre-label mt-4">본문
          <textarea className="gre-field" lang="en" rows={9} value={draft?.body ?? ''} readOnly />
        </label>
      </ConceptCard>
    </div>
  );
}
