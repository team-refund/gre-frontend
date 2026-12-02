'use client';

import { useEffect, useState } from 'react';

import { ConceptCard, ConceptLink } from '@/components/ui/ConceptLayout';
import { gmailErrorMessage } from '@/features/gmail/api/gmailApi';

import {
  approveEmailDraft, getEmailDraft, getEmailSendAttempts, reopenEmailDraft, requestEmailDraftRevision, sendEmailDraft, updateEmailDraft,
} from '../api/emailDraftApi';

const ACTION_STAGE = {
  revise: 'AI 수정 중',
  save: '초안 저장 중',
  approve: '승인 중',
  reopen: '승인 취소 중',
  send: '발송 요청 중',
  check: '발송 상태 확인 중',
};

const SEND_STATUS = {
  SENDING: '발송 중',
  SENT: '발송 완료',
  FAILED: '발송 실패',
  UNKNOWN: '발송 결과 확인 필요',
};

export default function EmailDraftEditor({ draftId }) {
  const [draft, setDraft] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [selectedEvidenceId, setSelectedEvidenceId] = useState('');
  const [isSendUnconfirmed, setIsSendUnconfirmed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getEmailDraft(draftId, controller.signal),
      getEmailSendAttempts(draftId, controller.signal),
    ]).then(([details, attempts]) => {
      if (controller.signal.aborted) return;
      setDraft(details);
      setAttempt(attempts[0] ?? null);
    }).catch((failure) => {
      if (!controller.signal.aborted) {
        setError(gmailErrorMessage(failure, '이메일 초안을 불러오지 못했어요.'));
      }
    });
    return () => controller.abort();
  }, [draftId]);

  function handleChange(event) {
    const { name, value } = event.target;
    setNotice('');
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function handleAddAttachment() {
    const evidenceId = Number(selectedEvidenceId);
    if (!canEdit || action || !evidenceId) return;
    setNotice('');
    setDraft((current) => {
      const ids = current.attachmentEvidenceIds ?? [];
      if (ids.includes(evidenceId)) return current;
      return { ...current, attachmentEvidenceIds: [...ids, evidenceId] };
    });
    setSelectedEvidenceId('');
  }

  function handleRemoveAttachment(evidenceId) {
    if (!canEdit || action) return;
    setNotice('');
    setDraft((current) => ({
      ...current,
      attachmentEvidenceIds: (current.attachmentEvidenceIds ?? []).filter((id) => id !== evidenceId),
    }));
  }

  function handleInstructionsKeyDown(event) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing
        || event.nativeEvent.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat && canRevise && !action && instructions.trim()) {
      event.currentTarget.form.requestSubmit();
    }
  }

  async function handleRevisionSubmit(event) {
    event.preventDefault();
    const message = instructions.trim();
    if (!canRevise || action || !message) return;

    setAction('revise');
    setAssistantMessage('');
    setError('');
    setNotice('');
    try {
      const result = await requestEmailDraftRevision(
        draftId,
        {
          currentSubject: draft.subject,
          currentBody: draft.body,
          instructions: message,
          language: 'en',
        },
        {
          onDelta: (delta) => setAssistantMessage((current) => current + delta),
        },
      );
      setInstructions('');
      if (result.clarificationRequired) {
        setNotice('수정 지시 확인 필요');
        setAssistantMessage(result.summary || '어떤 부분을 수정할지 다시 알려 주세요.');
      } else if (result.subject !== draft.subject || result.body !== draft.body) {
        setDraft((current) => ({ ...current, subject: result.subject, body: result.body }));
        setNotice('AI 수정 완료');
        setAssistantMessage(result.summary || 'AI 수정안을 오른쪽 초안에 반영했어요.');
      } else {
        setNotice('변경 없음');
        setAssistantMessage('제목과 본문에 반영할 변경이 없어요.');
      }
    } catch (failure) {
      setError(failure.message || '초안 수정에 실패했어요.');
    } finally {
      setAction('');
    }
  }

  async function handleDraftSubmit(event) {
    event.preventDefault();
    if (!canEdit || action) return;

    const shouldApprove = event.nativeEvent.submitter?.value === 'approve';
    setAction(shouldApprove ? 'approve' : 'save');
    setError('');
    setNotice('');
    try {
      const content = {
        to: draft.to.trim(),
        subject: draft.subject.trim(),
        body: draft.body,
        attachmentEvidenceIds: draft.attachmentEvidenceIds ?? [],
      };
      if (shouldApprove) {
        const approved = await approveEmailDraft(draftId, content);
        setDraft((current) => ({ ...current, ...content, status: approved.status }));
      } else {
        setDraft(await updateEmailDraft(draftId, content));
        setNotice('초안 저장 완료');
      }
    } catch (failure) {
      const fallback = shouldApprove ? '이메일 초안을 승인하지 못했어요.' : '초안을 저장하지 못했어요.';
      setError(gmailErrorMessage(failure, fallback));
    } finally {
      setAction('');
    }
  }

  async function handleReopen() {
    if (!canSend || action) return;
    setAction('reopen');
    setError('');
    setNotice('');
    try {
      setDraft(await reopenEmailDraft(draftId));
      setNotice('승인 취소 완료');
    } catch (failure) {
      setError(gmailErrorMessage(failure, '초안 승인을 취소하지 못했어요.'));
    } finally {
      setAction('');
    }
  }

  async function handleSend() {
    setAction('send');
    setError('');
    try {
      const result = await sendEmailDraft(draftId, window.crypto.randomUUID());
      setAttempt(result);
    } catch (failure) {
      if (!failure?.status || failure.status >= 500 || failure.action === 'CHECK_SEND_STATUS') {
        setIsSendUnconfirmed(true);
        setError('발송 결과를 확인하지 못했어요. 다시 보내기 전에 발송 상태를 확인해 주세요.');
      } else {
        setError(gmailErrorMessage(failure, '이메일을 발송하지 못했어요.'));
      }
    } finally {
      setAction('');
    }
  }

  async function handleCheckStatus() {
    setAction('check');
    setError('');
    try {
      const attempts = await getEmailSendAttempts(draftId);
      setAttempt(attempts[0] ?? null);
      if (attempts.length > 0) setIsSendUnconfirmed(false);
    } catch (failure) {
      setError(gmailErrorMessage(failure, '발송 상태를 확인하지 못했어요.'));
    } finally {
      setAction('');
    }
  }

  const canEdit = draft?.status === 'DRAFT' && !attempt && !isSendUnconfirmed;
  const canRevise = canEdit && Boolean(draft.subject?.trim() && draft.body?.trim());
  const canSend = draft?.status === 'FINALIZED' && !attempt && !isSendUnconfirmed;
  const attachmentIds = draft?.attachmentEvidenceIds ?? [];
  const availableEvidences = draft?.availableEvidences ?? [];
  const evidenceById = new Map(availableEvidences.map((item) => [item.id, item]));
  const attachedEvidences = attachmentIds.map(
    (id) => evidenceById.get(id) ?? { id, originalFilename: `증빙 #${id}` },
  );
  const addableEvidences = availableEvidences.filter((item) => !attachmentIds.includes(item.id));
  const stageMessage = ACTION_STAGE[action]
    || SEND_STATUS[attempt?.status]
    || (isSendUnconfirmed ? '발송 상태 확인 필요' : '')
    || notice
    || (canEdit ? '초안 준비 완료' : '')
    || (canSend ? '승인 완료' : '')
    || (draft?.status === 'SENT' ? SEND_STATUS.SENT : '')
    || (!draft && !error ? '초안 불러오는 중' : '');
  const isStagePending = Boolean(action) || attempt?.status === 'SENDING' || (!draft && !error);
  const stageIcon = isStagePending ? '⏳' : /확인 필요|실패|변경 없음/.test(stageMessage) ? '!' : '✓';

  return (
    <div className={canEdit ? "grid items-start gap-6 @4xl:grid-cols-[0.85fr_1.15fr]" : undefined}>
      {canEdit && (
        <ConceptCard title="AI와 이메일 다듬기">
          <form onSubmit={handleRevisionSubmit}>
            <label className="gre-label">수정할 내용을 입력하세요.
              <textarea className="gre-field min-h-24"
                value={instructions} onChange={(event) => setInstructions(event.target.value)}
                onKeyDown={handleInstructionsKeyDown} maxLength={2000} required
                disabled={Boolean(action) || !canRevise} />
            </label>
            <button type="submit" className="gre-button gre-button-primary mt-3"
              disabled={Boolean(action) || !canRevise || !instructions.trim()}>
              {action === 'revise' ? '초안 수정 중…' : '수정 요청 보내기 ↑'}
            </button>
            {!canRevise && <p className="mt-3 text-sm">제목과 본문을 입력해 주세요.</p>}
          </form>
          {assistantMessage && (
            <div className="mt-3 rounded-xl bg-gre-selection p-4 text-sm" role="status">
              <p className="mb-2 text-xs font-semibold text-gre-accent">GRE 작성 AI</p>
              <p className="whitespace-pre-wrap">{assistantMessage}</p>
            </div>
          )}
        </ConceptCard>
      )}
      <ConceptCard title="이메일 초안">
        <p role="status" aria-atomic="true" className="flex items-center gap-2 text-sm text-gre-muted">
          {stageMessage && <span aria-hidden="true" className="text-gre-accent">{stageIcon}</span>}
          {stageMessage}
        </p>
        {draft && (
          <>
            <form className="mt-4 grid gap-4" onSubmit={handleDraftSubmit}>
              <fieldset disabled={!canEdit || Boolean(action)} className="grid min-w-0 gap-4">
                <label className="gre-label">
                  받는 사람
                  <input className="gre-field" name="to" type="email" required maxLength={255}
                    value={draft.to ?? ''} onChange={handleChange} />
                </label>
                <label className="gre-label">
                  제목
                  <input className="gre-field" name="subject" required maxLength={255}
                    value={draft.subject ?? ''} onChange={handleChange} />
                </label>
                <label className="gre-label">
                  본문
                  <textarea className="gre-field" name="body" required rows={10} maxLength={20000}
                    value={draft.body ?? ''} onChange={handleChange} />
                </label>
              </fieldset>
              <div className="grid gap-2">
                <p className="text-sm font-medium">첨부파일 ({attachedEvidences.length})</p>
                {attachedEvidences.length > 0 ? (
                  <ul className="grid gap-1.5 text-sm">
                    {attachedEvidences.map((item) => (
                      <li key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-gre-border bg-gre-canvas px-3 py-2">
                        <span className="min-w-0 truncate">{item.originalFilename}</span>
                        {canEdit && (
                          <button type="button" className="text-xs text-gre-muted hover:text-red-700"
                            disabled={Boolean(action)} onClick={() => handleRemoveAttachment(item.id)}>
                            제거
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gre-muted">첨부된 파일이 없어요.</p>
                )}
                {canEdit && addableEvidences.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select className="gre-field flex-1" aria-label="추가할 첨부파일 선택"
                      value={selectedEvidenceId} disabled={Boolean(action)}
                      onChange={(event) => setSelectedEvidenceId(event.target.value)}>
                      <option value="">사건 증빙에서 첨부파일 선택</option>
                      {addableEvidences.map((item) => (
                        <option key={item.id} value={item.id}>{item.originalFilename}</option>
                      ))}
                    </select>
                    <button type="button" className="gre-button"
                      disabled={Boolean(action) || !selectedEvidenceId}
                      onClick={handleAddAttachment}>
                      첨부 추가
                    </button>
                  </div>
                )}
              </div>
              {(canEdit || canSend) && (
                <div className="flex flex-wrap gap-2">
                  {canSend ? (
                    <>
                      <button type="button" className="gre-button"
                        disabled={Boolean(action)} onClick={handleReopen}>
                        {action === 'reopen' ? '승인 취소 중…' : '승인 취소하고 편집'}
                      </button>
                      <button type="button" className="gre-button gre-button-primary"
                        disabled={Boolean(action)} onClick={handleSend}>
                        {action === 'send' ? '발송 요청 중…' : 'Gmail로 발송'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="submit" value="save" className="gre-button"
                        disabled={Boolean(action)}>
                        {action === 'save' ? '저장 중…' : '초안 저장'}
                      </button>
                      <button type="submit" value="approve" className="gre-button gre-button-primary"
                        disabled={Boolean(action)}>
                        {action === 'approve' ? '승인 중…' : '초안 승인'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </form>
            {(isSendUnconfirmed || ['SENDING', 'UNKNOWN'].includes(attempt?.status)) && (
              <button type="button" className="gre-button mt-3" disabled={Boolean(action)}
                onClick={handleCheckStatus}>
                {action === 'check' ? '확인 중…' : '발송 상태 확인'}
              </button>
            )}
          </>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <div className="mt-4">
          <ConceptLink href="/me/gmail-connections">Gmail 연결 관리</ConceptLink>
        </div>
      </ConceptCard>
    </div>
  );
}
