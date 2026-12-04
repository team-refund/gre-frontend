'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { gmailErrorMessage } from '@/features/gmail/api/gmailApi';
import DraftActionIcon from './DraftActionIcon';
import EmailDraftCard from './EmailDraftCard';
import EmailDraftTranslation from './EmailDraftTranslation';
import { useEmailDraftTranslation } from './useEmailDraftTranslation';
import { formatTimelineDate } from '../caseTimelineEntries';

import {
  approveEmailDraft, getEmailDraft, getEmailReplyThreads, getEmailSendAttempts, reopenEmailDraft, requestEmailDraftRevision, sendEmailDraft, updateEmailDraft,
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
  FAILED: '이메일 발송 실패',
  UNKNOWN: '발송 결과 확인 필요',
};

export default function EmailDraftEditor({ draftId }) {
  const router = useRouter();
  const draftFieldsRef = useRef(null);
  const { preview, requestTranslation, isTranslationOpen, setTranslationOpen } =
    useEmailDraftTranslation(draftId);
  const [draft, setDraft] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [previousAiContent, setPreviousAiContent] = useState(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState('');
  const [savedDraft, setSavedDraft] = useState(null);
  const [isSendUnconfirmed, setIsSendUnconfirmed] = useState(false);
  const [selectedReplyThread, setSelectedReplyThread] = useState(null);
  const [replyPage, setReplyPage] = useState(0);
  const [replyThreads, setReplyThreads] = useState(null);
  const [replyThreadsError, setReplyThreadsError] = useState('');
  const hasSendFailed = attempt?.status === 'FAILED' && !isSendUnconfirmed;
  const canRetrySend = hasSendFailed && Number.isInteger(attempt.attemptCount);
  const canSend = draft?.status === 'FINALIZED'
    && (!attempt || canRetrySend) && !isSendUnconfirmed;
  const replyThreadId = selectedReplyThread?.threadId;
  const isLoadingReplyThreads = replyThreads === null && !replyThreadsError;

  useEffect(() => {
    if (!canSend) return;
    const controller = new AbortController();
    getEmailReplyThreads(draftId, replyPage, controller.signal)
      .then((threads) => {
        if (!controller.signal.aborted) setReplyThreads(threads);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setReplyThreads(null);
          setReplyThreadsError(gmailErrorMessage(failure, '답장할 이메일 대화를 불러오지 못했어요.'));
        }
      });
    return () => controller.abort();
  }, [canSend, draftId, replyPage]);

  function changeReplyPage(page) {
    setReplyThreads(null);
    setReplyThreadsError('');
    setReplyPage(page);
  }

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getEmailDraft(draftId, controller.signal),
      getEmailSendAttempts(draftId, controller.signal),
    ]).then(([details, attempts]) => {
      if (controller.signal.aborted) return;
      setDraft(details);
      setSavedDraft(details);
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
    if (name === 'subject' || name === 'body') setPreviousAiContent(null);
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
      handleRevisionSubmit();
    }
  }

  async function handleRevisionSubmit() {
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
        setPreviousAiContent({ subject: draft.subject, body: draft.body });
        setDraft((current) => ({ ...current, subject: result.subject, body: result.body }));
        if (isTranslationOpen(draft.subject, draft.body)) {
          void requestTranslation(result.subject, result.body, { keepOpen: true });
        }
        setNotice('AI 수정 완료');
        setAssistantMessage(result.summary || 'AI 수정안을 이메일 초안에 반영했어요.');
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

  function handleUndoAiRevision() {
    if (!canEdit || action || !previousAiContent) return;
    setDraft((current) => ({ ...current, ...previousAiContent }));
    setPreviousAiContent(null);
    setAssistantMessage('');
    setError('');
    setNotice('AI 수정 전 내용으로 되돌렸어요.');
  }

  async function handleDraftSubmit(shouldApprove = false) {
    if (!canEdit || action) return;
    const fields = [...draftFieldsRef.current.querySelectorAll('input, textarea')];
    const invalidField = fields.find((field) => !field.checkValidity());
    if (invalidField) {
      invalidField.reportValidity();
      return;
    }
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
        setReplyThreads(null);
        setReplyThreadsError('');
        setSelectedReplyThread(null);
        setReplyPage(0);
        setDraft((current) => ({ ...current, ...content, status: approved.status }));
        setSavedDraft(content);
        router.refresh();
      } else {
        await updateEmailDraft(draftId, content);
        const saved = await getEmailDraft(draftId);
        const savedAttachmentIds = saved.attachmentEvidenceIds ?? [];
        const matchesContent = ['to', 'subject', 'body'].every(
          (field) => saved[field] === content[field],
        );
        const matchesAttachments = savedAttachmentIds.length === content.attachmentEvidenceIds.length
          && content.attachmentEvidenceIds.every((id) => savedAttachmentIds.includes(id));
        if (!matchesContent || !matchesAttachments) {
          throw new Error('저장한 내용이 서버에 반영되지 않았어요. 현재 내용을 유지했으니 다시 저장해 주세요.');
        }
        setDraft(saved);
        setSavedDraft(saved);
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
    if (!canSend || attempt || action) return;
    setAction('reopen');
    setError('');
    setNotice('');
    try {
      const reopened = await reopenEmailDraft(draftId);
      setDraft(reopened);
      setSavedDraft(reopened);
      setNotice('승인 취소 완료');
      router.refresh();
    } catch (failure) {
      setError(gmailErrorMessage(failure, '초안 승인을 취소하지 못했어요.'));
    } finally {
      setAction('');
    }
  }

  async function handleSend() {
    if (!canSend || action || isLoadingReplyThreads) return;
    setAction('send');
    setError('');
    try {
      const result = await sendEmailDraft(
        draftId, window.crypto.randomUUID(), replyThreadId,
        canRetrySend ? attempt.attemptCount : undefined,
      );
      setAttempt(result);
      if (result.status === 'SENT') {
        setDraft((current) => ({ ...current, status: 'SENT' }));
        router.refresh();
      }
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
      if (attempts[0]?.status === 'SENT') {
        setDraft((current) => ({ ...current, status: 'SENT' }));
        router.refresh();
      }
      if (attempts.length > 0) setIsSendUnconfirmed(false);
    } catch (failure) {
      setError(gmailErrorMessage(failure, '발송 상태를 확인하지 못했어요.'));
    } finally {
      setAction('');
    }
  }

  const canEdit = draft?.status === 'DRAFT' && !attempt && !isSendUnconfirmed;
  const canRevise = canEdit && Boolean(draft.subject?.trim() && draft.body?.trim());
  const attachmentIds = draft?.attachmentEvidenceIds ?? [];
  const availableEvidences = draft?.availableEvidences ?? [];
  const evidenceById = new Map(availableEvidences.map((item) => [item.id, item]));
  const attachedEvidences = attachmentIds.map(
    (id) => evidenceById.get(id) ?? { id, originalFilename: `증빙 #${id}` },
  );
  const addableEvidences = availableEvidences.filter((item) => !attachmentIds.includes(item.id));
  const savedAttachmentIds = savedDraft?.attachmentEvidenceIds ?? [];
  const hasUnsavedAttachments = attachmentIds.length !== savedAttachmentIds.length
    || attachmentIds.some((id) => !savedAttachmentIds.includes(id));
  const hasUnsavedChanges = canEdit && savedDraft !== null
    && (hasUnsavedAttachments || ['to', 'subject', 'body'].some(
      (field) => (draft[field] ?? '') !== (savedDraft[field] ?? ''),
    ));

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    function handleBeforeUnload(event) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  function handleCaseNavigation(event) {
    if (hasUnsavedChanges
        && !window.confirm('저장하지 않은 변경사항이 있어요. 이동할까요?')) {
      event.preventDefault();
    }
  }

  const isFailureStage = hasSendFailed && !action;
  const isSent = attempt?.status === 'SENT' || (!attempt && draft?.status === 'SENT');
  const isSuccessStage = isSent && !action && !isSendUnconfirmed;
  const stageStyle = isFailureStage ? 'bg-red-50 text-red-800'
    : isSuccessStage ? 'bg-emerald-50 text-emerald-800' : 'text-gre-muted';
  const stageIconStyle = isFailureStage ? 'text-red-700'
    : isSuccessStage ? 'text-emerald-700' : 'text-gre-accent';
  const stageMessage = (canRetrySend && action === 'send' ? '재발송 중…' : ACTION_STAGE[action])
    || (isSendUnconfirmed ? '발송 상태 확인 필요' : '')
    || SEND_STATUS[attempt?.status]
    || (hasUnsavedChanges
      ? notice ? `${notice} · 저장 안 됨` : '저장 안 됨'
      : notice)
    || (canEdit ? '초안 준비 완료' : '')
    || (canSend ? '승인 완료' : '')
    || (draft?.status === 'SENT' ? SEND_STATUS.SENT : '')
    || (!draft && !error ? '초안 불러오는 중' : '');
  const isStagePending = Boolean(action) || attempt?.status === 'SENDING' || (!draft && !error);
  const stageIcon = isStagePending ? '⏳' : /확인 필요|실패|변경 없음/.test(stageMessage) ? '!' : '✓';

  const caseDetailHref = draft?.caseId != null
    ? `/cases/detail?id=${encodeURIComponent(draft.caseId)}`
    : null;
  const caseNavigation = caseDetailHref
    ? <Link href={caseDetailHref} className="gre-button" onClick={handleCaseNavigation}>
      ← 사건 상세
    </Link>
    : <ConceptLink href="/cases">← 내 사건</ConceptLink>;

  return (
    <ConceptPage
      title="이메일 초안 작성·발송"
      description="초안을 검토하고 승인한 뒤 Gmail로 보내세요."
      action={caseNavigation}
    >
      <div className={draft ? 'grid items-start gap-6 @min-[640px]:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)]' : undefined}>
        <EmailDraftCard title="이메일 초안">
          <p role="status" aria-atomic="true"
            className={`flex items-center gap-2 text-sm ${stageStyle}
              ${isFailureStage || isSuccessStage ? 'w-full px-3 py-2' : ''}`}>
            {stageMessage && (
              <span aria-hidden="true" className={stageIconStyle}>
                {stageIcon}
              </span>
            )}
            {stageMessage}
          </p>
          {draft && (
            <>
              <div className="mt-4 grid gap-4">
                <fieldset ref={draftFieldsRef} disabled={!canEdit || Boolean(action)} className="grid min-w-0 gap-4">
                  <label className="gre-label">
                    받는 사람
                    <input className="gre-field border-gre-accent/30 focus:border-gre-accent" name="to" type="email" required maxLength={255}
                      value={draft.to ?? ''} onChange={handleChange} />
                  </label>
                  <label className="gre-label">
                    제목
                    <input className="gre-field border-gre-accent/30 focus:border-gre-accent" name="subject" required maxLength={255}
                      value={draft.subject ?? ''} onChange={handleChange} />
                  </label>
                  <label className="gre-label">
                    본문
                    <textarea className="gre-field border-gre-accent/30 focus:border-gre-accent" name="body" required rows={14} maxLength={20000}
                      value={draft.body ?? ''} onChange={handleChange} />
                  </label>
                </fieldset>
                <EmailDraftTranslation subject={draft.subject} body={draft.body}
                  preview={preview} onTranslate={requestTranslation}
                  onToggle={setTranslationOpen} />
                {canSend && (
                  <div>
                    <details className="border-t border-gre-border pt-3 text-sm">
                      <summary className="cursor-pointer py-1 text-sm text-gre-muted hover:text-gre-text">
                        기존 Gmail 대화에 답장
                      </summary>
                      <div className="mt-3">
                        {replyThreads?.items.length > 0 && (
                          <ul className="divide-y divide-gre-border/70">
                            {replyThreads.items.map((thread) => (
                              <li key={thread.threadId}>
                                <button type="button" disabled={Boolean(action)}
                                  aria-pressed={replyThreadId === thread.threadId}
                                  onClick={() => setSelectedReplyThread(
                                    replyThreadId === thread.threadId ? null : thread,
                                  )}
                                  className={`flex w-full items-center gap-3 px-1 py-3
                                    text-left hover:text-gre-accent focus-visible:outline-2
                                    focus-visible:outline-gre-accent disabled:opacity-50
                                    ${replyThreadId === thread.threadId ? 'text-gre-accent' : ''}`}>
                                  <span className="min-w-0 flex-1">
                                    <span className="block font-medium wrap-anywhere">
                                      {thread.subject || '제목 없는 대화'}
                                    </span>
                                    <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gre-muted">
                                      <span className="wrap-anywhere">{thread.sender || '발신자 미상'}</span>
                                      <time dateTime={thread.occurredAt ?? undefined}>
                                        {formatTimelineDate(thread.occurredAt)}
                                      </time>
                                    </span>
                                  </span>
                                  <span aria-hidden="true" className="shrink-0 text-gre-accent">
                                    {replyThreadId === thread.threadId ? '✓ 선택됨' : ''}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {replyThreads?.items.length === 0 && <p className="text-sm text-gre-muted">표시할 대화가 없어요.</p>}
                        {(replyPage > 0 || replyThreads?.hasNext) && (
                          <nav className="mt-2 flex items-center gap-2" aria-label="이메일 대화 페이지">
                            <button type="button" className="gre-button"
                              disabled={Boolean(action) || isLoadingReplyThreads || replyPage === 0}
                              onClick={() => changeReplyPage(replyPage - 1)}>이전</button>
                            <span aria-current="page" className="text-sm">{replyPage + 1} 페이지</span>
                            <button type="button" className="gre-button"
                              disabled={Boolean(action) || isLoadingReplyThreads || !replyThreads?.hasNext}
                              onClick={() => changeReplyPage(replyPage + 1)}>다음</button>
                          </nav>
                        )}
                        {isLoadingReplyThreads && <p role="status">기존 대화를 불러오는 중이에요.</p>}
                        {replyThreadsError && <p role="alert">{replyThreadsError}</p>}
                      </div>
                    </details>

                  </div>
                )}
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gre-border pt-3">
                    <Link href="/me" className="mr-auto text-sm text-gre-muted underline underline-offset-4">
                      Gmail 연결 관리
                    </Link>
                  {canSend && (
                    <>
                      {!attempt && (
                        <DraftActionIcon action="edit" disabled={Boolean(action)}
                          onClick={handleReopen}
                          label={action === 'reopen' ? '승인 취소 중…' : '승인 취소하고 편집'} />
                      )}
                      <DraftActionIcon action={canRetrySend ? 'resend' : 'send'} onClick={handleSend}
                        disabled={Boolean(action) || isLoadingReplyThreads}
                        label={canRetrySend ? 'Gmail로 재발송'
                          : action === 'send' ? '발송 요청 중…'
                          : replyThreadId ? 'Gmail로 답장' : 'Gmail로 발송'} />
                    </>
                  )}
                  {canEdit && (
                    <>
                      <DraftActionIcon action="save" onClick={() => handleDraftSubmit()}
                        disabled={Boolean(action)}
                        label={action === 'save' ? '저장 중…' : '초안 저장'} />
                      <DraftActionIcon action="approve" onClick={() => handleDraftSubmit(true)}
                        disabled={Boolean(action)}
                        label={action === 'approve' ? '승인 중…' : '발송 승인'} />
                    </>
                  )}
                </div>
              </div>
              {(isSendUnconfirmed || ['SENDING', 'UNKNOWN'].includes(attempt?.status)) && (
                <div className="mt-4 flex justify-end">
                  <button type="button" className="gre-button" disabled={Boolean(action)}
                    onClick={handleCheckStatus}>
                    {action === 'check' ? '확인 중…' : '발송 상태 확인'}
                  </button>
                </div>
              )}
            </>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          {!draft && <div className="mt-4">
            <Link href="/me" className="text-sm text-gre-muted underline underline-offset-4">
              Gmail 연결 관리
            </Link>
          </div>}
        </EmailDraftCard>
        {draft && (
          <div className="grid min-w-0 gap-6">
            <EmailDraftCard title={`첨부파일 (${attachedEvidences.length})`}>
              <div className="grid gap-3">
                {attachedEvidences.length > 0 ? (
                  <ul className="divide-y divide-gre-border rounded-lg border border-gre-accent/30 text-sm">
                    {attachedEvidences.map((item) => (
                      <li key={item.id}
                        className="flex min-w-0 items-center gap-2 px-3 py-2">
                        <a className="min-w-0 flex-1 rounded-sm py-1 font-medium wrap-anywhere
                            hover:text-gre-accent hover:underline focus-visible:outline-2"
                          href={`/api/cases/${encodeURIComponent(draft.caseId)}/evidences/${encodeURIComponent(item.id)}/file`}
                          target="_blank" rel="noreferrer">
                          {item.originalFilename || `증빙 #${item.id}`}
                        </a>
                        {canEdit && (
                          <button type="button" className="shrink-0 rounded px-2 py-1.5 text-xs text-gre-muted
                              hover:bg-gre-canvas hover:text-red-700 focus-visible:outline-2
                              disabled:opacity-50"
                            aria-label={`${item.originalFilename || `증빙 #${item.id}`} 제거`}
                            disabled={Boolean(action)} onClick={() => handleRemoveAttachment(item.id)}>
                            제거
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-gre-accent/30 bg-gre-canvas px-3 py-2.5 text-xs text-gre-muted">
                    {canEdit && availableEvidences.length === 0
                      ? '첨부할 사건 증빙이 없어요.' : '첨부된 파일이 없어요.'}
                  </p>
                )}
                {canEdit && hasUnsavedAttachments && (
                  <p role="status" className="text-xs text-gre-muted">
                    저장 또는 승인하면 반영돼요.
                  </p>
                )}
                {canEdit && addableEvidences.length > 0 && (
                  <div className="flex min-w-0 items-center gap-2">
                    <select className="gre-field min-w-0 flex-1 truncate border-gre-accent/30 focus:border-gre-accent"
                      aria-label="추가할 첨부파일 선택"
                      value={selectedEvidenceId} disabled={Boolean(action)}
                      onChange={(event) => setSelectedEvidenceId(event.target.value)}>
                      <option value="">첨부할 증빙 선택</option>
                      {addableEvidences.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.originalFilename || `증빙 #${item.id}`}
                        </option>
                      ))}
                    </select>
                    <DraftActionIcon action="add" label="첨부 추가" onClick={handleAddAttachment}
                      disabled={Boolean(action) || !selectedEvidenceId} />
                  </div>
                )}
              </div>
            </EmailDraftCard>
            {canEdit && (
              <EmailDraftCard title="AI와 이메일 다듬기">
                <div>
                  <label className="gre-label">수정할 내용을 입력하세요.
                    <textarea className="gre-field min-h-24 border-gre-accent/30 focus:border-gre-accent"
                      value={instructions} onChange={(event) => setInstructions(event.target.value)}
                      onKeyDown={handleInstructionsKeyDown} maxLength={2000} required
                      disabled={Boolean(action) || !canRevise} />
                  </label>
                  <div className="mt-2 flex items-center justify-end gap-2">
                    {previousAiContent && (
                      <button type="button" onClick={handleUndoAiRevision} disabled={Boolean(action)}
                        className="rounded px-2 py-2 text-xs text-gre-muted hover:text-gre-accent
                          focus-visible:outline-2 disabled:opacity-50">
                        AI 수정 되돌리기
                      </button>
                    )}
                    <DraftActionIcon action="revise" onClick={handleRevisionSubmit}
                      disabled={Boolean(action) || !canRevise || !instructions.trim()}
                      label={action === 'revise' ? '초안 수정 중…' : '수정 요청 보내기'} />
                  </div>
                  {!canRevise && <p className="mt-3 text-sm">제목과 본문을 입력해 주세요.</p>}
                </div>
                {assistantMessage && (
                  <div className="mt-3 rounded-xl border border-gre-accent/30 bg-gre-selection p-4 text-sm wrap-anywhere" role="status">
                    <p className="mb-2 text-xs font-semibold text-gre-accent">이메일 작성 도우미</p>
                    <p className="whitespace-pre-wrap">{assistantMessage}</p>
                  </div>
                )}
              </EmailDraftCard>
            )}
          </div>
        )}
      </div>
    </ConceptPage>
  );
}
