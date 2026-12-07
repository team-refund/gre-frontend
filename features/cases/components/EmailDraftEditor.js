'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { gmailErrorMessage } from '@/features/gmail/api/gmailApi';
import DraftActionIcon from './DraftActionIcon';
import './draft-evidence-select.css';
import EmailDraftAttachmentPhoto from './EmailDraftAttachmentPhoto';
import EmailDraftCard from './EmailDraftCard';
import EmailDraftHistory from './EmailDraftHistory';
import EmailDraftTranslation from './EmailDraftTranslation';
import { useEmailDraftTranslation } from './useEmailDraftTranslation';
import { formatTimelineDate } from '../caseTimelineEntries';

import {
  approveEmailDraft, getEmailDraft, getEmailReplyThreads, getEmailSendAttempts, reopenEmailDraft, requestEmailDraftRevision, sendEmailDraft, updateEmailDraft,
} from '../api/emailDraftApi';

const REVISION_GUIDES = [
  { label: '더 정중하게', instruction: '사실관계는 유지하면서 더 정중한 표현으로 다듬어 주세요.' },
  { label: '짧고 명확하게', instruction: '핵심 사실과 요청을 유지하면서 문장을 짧고 명확하게 다듬어 주세요.' },
  { label: '환불 요청 명확히', instruction: '환불을 원하는 이유와 요청사항이 분명하게 드러나도록 다듬어 주세요.' },
];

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

export default function EmailDraftEditor({ draftId, simulateSendFailure = false }) {
  const router = useRouter();
  const draftFieldsRef = useRef(null);
  const attachmentPreviewRef = useRef(null);
  const attachmentPreviewTitleId = useId();
  const [previewAttachment, setPreviewAttachment] = useState(null);
  const instructionsRef = useRef(null);
  const shouldFocusInstructions = useRef(false);
  const { preview, requestTranslation, isTranslationOpen, setTranslationOpen } =
    useEmailDraftTranslation(draftId);
  const [draft, setDraft] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [instructions, setInstructions] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [revisionId, setRevisionId] = useState(null);
  const [revisionError, setRevisionError] = useState('');
  const [highlightedFields, setHighlightedFields] = useState(null);
  const [previousAiContent, setPreviousAiContent] = useState(null);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState('');
  const [savedDraft, setSavedDraft] = useState(null);
  const [isSendUnconfirmed, setIsSendUnconfirmed] = useState(false);
  const [selectedReplyThread, setSelectedReplyThread] = useState(null);
  const [replyPage, setReplyPage] = useState(0);
  const [areReplyThreadsOpen, setReplyThreadsOpen] = useState(false);
  const replyThreadsId = useId();
  const [replyThreads, setReplyThreads] = useState(null);
  const [replyThreadsError, setReplyThreadsError] = useState('');
  const hasSendFailed = attempt?.status === 'FAILED' && !isSendUnconfirmed;
  const canRetrySend = hasSendFailed && Number.isInteger(attempt.attemptCount);
  const canSend = (draft?.status === 'FINALIZED' || (simulateSendFailure && Boolean(draft)))
    && (!attempt || canRetrySend) && !isSendUnconfirmed;
  const showReplyThreads = canSend && !simulateSendFailure;
  const replyThreadId = selectedReplyThread?.threadId;
  const isLoadingReplyThreads = !simulateSendFailure && replyThreads === null && !replyThreadsError;

  useEffect(() => {
    if (!canSend || simulateSendFailure) return;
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
  }, [canSend, draftId, replyPage, simulateSendFailure]);

  function changeReplyPage(page) {
    setReplyThreads(null);
    setReplyThreadsError('');
    setReplyPage(page);
  }

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getEmailDraft(draftId, controller.signal),
      simulateSendFailure ? [] : getEmailSendAttempts(draftId, controller.signal),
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
  }, [draftId, simulateSendFailure]);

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

  useEffect(() => {
    if (!shouldFocusInstructions.current) return;
    shouldFocusInstructions.current = false;
    const field = instructionsRef.current;
    field?.focus();
    field?.setSelectionRange(instructions.length, instructions.length);
  }, [instructions]);

  useEffect(() => {
    if (!highlightedFields) return;
    const timeout = window.setTimeout(() => setHighlightedFields(null), 650);
    return () => window.clearTimeout(timeout);
  }, [highlightedFields]);

  async function handleRevisionSubmit() {
    const message = instructions.trim();
    if (!canRevise || action || !message) return;

    setAction('revise');
    setAssistantMessage('');
    setRevisionError('');
    setHighlightedFields(null);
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
      setRevisionId(result.assistantMessageId);
      setInstructions('');
      if (result.clarificationRequired) {
        setNotice('수정 지시 확인 필요');
        setAssistantMessage(result.summary || '어떤 부분을 수정할지 다시 알려 주세요.');
      } else if (result.subject !== draft.subject || result.body !== draft.body) {
        setPreviousAiContent({ subject: draft.subject, body: draft.body });
        setHighlightedFields({
          subject: result.subject !== draft.subject,
          body: result.body !== draft.body,
        });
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
      setAssistantMessage('');
      setRevisionError(failure.message || '초안 수정에 실패했어요.');
    } finally {
      setAction('');
    }
  }

  function handleUndoAiRevision() {
    if (!canEdit || action || !previousAiContent) return;
    setHighlightedFields(null);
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
        setReplyThreadsOpen(false);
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
      if (simulateSendFailure) {
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        setAttempt({ status: 'FAILED', attemptCount: (attempt?.attemptCount ?? 0) + 1 });
        return;
      }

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

  const canEdit = !simulateSendFailure && draft?.status === 'DRAFT' && !attempt && !isSendUnconfirmed;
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
    const returnPoint = 'emailDraftReturnPoint';
    const guard = 'emailDraftBackGuard';
    const url = window.location.href;

    function addGuard() {
      window.history.pushState({ ...window.history.state, [guard]: draftId }, '', url);
    }

    if (hasUnsavedChanges && window.history.state?.[guard] !== draftId) {
      window.history.replaceState({
        ...window.history.state, [returnPoint]: draftId,
      }, '', url);
      addGuard();
    }

    let isOnGuard = window.history.state?.[guard] === draftId;

    function handleBack(event) {
      const wasOnGuard = isOnGuard;
      isOnGuard = event.state?.[guard] === draftId;
      if (!wasOnGuard || window.location.href !== url
          || event.state?.[returnPoint] !== draftId || event.state?.[guard] === draftId) return;

      if (hasUnsavedChanges && !window.confirm('저장하지 않은 변경사항이 있어요. 이동할까요?')) {
        addGuard();
        isOnGuard = true;
        return;
      }

      // The first back step reached the same editor URL. Continue to the previous page.
      window.removeEventListener('beforeunload', preventReload);
      window.history.back();
    }

    function preventReload(event) {
      event.preventDefault();
      event.returnValue = '';
    }

    if (hasUnsavedChanges) window.addEventListener('beforeunload', preventReload);
    window.addEventListener('popstate', handleBack);
    return () => {
      window.removeEventListener('beforeunload', preventReload);
      window.removeEventListener('popstate', handleBack);
    };
  }, [draftId, hasUnsavedChanges]);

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
  const isStageWarning = /확인 필요|실패/.test(stageMessage);
  const isStageNeutral = stageMessage === '저장 안 됨' || stageMessage === '변경 없음';
  const stageIcon = isStageWarning ? '!' : isStageNeutral ? '·' : '✓';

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
      <div className={draft ? 'grid items-start gap-6 [--email-draft-sticky-top:70px] @min-[640px]:grid-cols-[minmax(0,2fr)_minmax(220px,1fr)]' : undefined}>
        <EmailDraftCard title="이메일 초안" className="@min-[640px]:sticky @min-[640px]:top-[var(--email-draft-sticky-top)]">
          {simulateSendFailure && (
            <p className="mb-2 rounded-md bg-gre-selection px-3 py-2 text-xs text-gre-text">
              발송 실패 검증 모드 · 실제 메일은 발송되지 않아요.
            </p>
          )}
          <p role="status" aria-atomic="true"
            className={`flex items-center gap-2 text-sm ${stageStyle}
              ${isFailureStage || isSuccessStage ? 'w-full px-3 py-2' : ''}`}>
            {stageMessage && (
              <span key={stageMessage} aria-hidden="true"
                className={`inline-grid size-4 shrink-0 place-items-center ${stageIconStyle}`}>
                {isStagePending ? (
                  <span className="size-3 rounded-full border-2 border-current border-r-transparent
                    motion-safe:animate-spin" />
                ) : (
                  <span className={`text-sm font-semibold leading-none ${isFailureStage
                    ? 'gre-email-draft-failure-icon'
                    : isStageWarning || isStageNeutral
                    ? ''
                    : 'motion-safe:animate-[gre-email-draft-accent_300ms_ease-out]'}`}>
                    {stageIcon}
                  </span>
                )}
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
                    <input className={`gre-field ring-2 focus:border-gre-accent
                      motion-safe:transition-[border-color,box-shadow] motion-safe:duration-300
                      ${highlightedFields?.subject ? 'border-gre-accent ring-gre-accent/20'
                        : 'border-gre-accent/30 ring-transparent'}`} name="subject" required maxLength={255}
                      value={draft.subject ?? ''} onChange={handleChange} />
                  </label>
                  <label className="gre-label">
                    본문
                    <textarea className={`gre-field ring-2 focus:border-gre-accent
                      motion-safe:transition-[border-color,box-shadow] motion-safe:duration-300
                      ${highlightedFields?.body ? 'border-gre-accent ring-gre-accent/20'
                        : 'border-gre-accent/30 ring-transparent'}`} name="body" required rows={14} maxLength={20000}
                      value={draft.body ?? ''} onChange={handleChange} />
                  </label>
                </fieldset>
                <div className="min-w-0">
                  <EmailDraftTranslation subject={draft.subject} body={draft.body}
                    preview={preview} onTranslate={requestTranslation}
                    onToggle={setTranslationOpen} />
                  <div inert={!showReplyThreads}
                    className={`transition-[grid-template-rows,opacity,display] transition-discrete
                      ease-out motion-reduce:transition-none ${showReplyThreads
                        ? 'grid grid-rows-[1fr] opacity-100 duration-200 starting:grid-rows-[0fr] starting:opacity-0'
                        : 'hidden grid-rows-[0fr] opacity-0 duration-[200ms,120ms,200ms]'}`}>
                    <div className="min-h-0 overflow-hidden">
                      <div className="mt-4 border-t border-gre-border pt-3 text-sm">
                        <button type="button" aria-controls={replyThreadsId} aria-expanded={areReplyThreadsOpen}
                          onClick={() => setReplyThreadsOpen((open) => !open)}
                          className="flex items-center gap-2 rounded-sm py-1 text-gre-muted hover:text-gre-text
                            focus-visible:outline-2 focus-visible:outline-gre-accent">
                          <span aria-hidden="true"
                            className={`size-1.5 border-r border-b border-current transition-transform
                              duration-[160ms] ease-out motion-reduce:transition-none
                              ${areReplyThreadsOpen ? 'rotate-45' : '-rotate-45'}`} />
                          기존 Gmail 대화에 답장
                        </button>
                        <div id={replyThreadsId} aria-hidden={!areReplyThreadsOpen} inert={!areReplyThreadsOpen}
                          className={`grid transition-[grid-template-rows] duration-[160ms] ease-out
                            motion-reduce:transition-none ${areReplyThreadsOpen
                              ? 'grid-rows-[1fr]'
                              : 'grid-rows-[0fr]'}`}>
                          <div className="min-h-0 overflow-hidden">
                            <div className="pt-3">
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
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gre-border pt-3">
                    <Link href="/me" className="mr-auto text-sm text-gre-muted underline underline-offset-4">
                      Gmail 연결 관리
                    </Link>
                  {canSend && (
                    <>
                      {!attempt && !simulateSendFailure && (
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
                      {hasUnsavedChanges && (
                        <span role="status" className="text-xs text-gre-muted">
                          저장하지 않은 변경사항
                        </span>
                      )}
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
          <div className="flex min-w-0 flex-col gap-6 @min-[640px]:self-stretch">
            <EmailDraftCard title={`첨부파일 (${attachedEvidences.length})`} collapsible>
              <div className="grid gap-3">
                {attachedEvidences.length > 0 ? (
                  <ul className="grid gap-2" aria-label="첨부된 파일">
                    {attachedEvidences.map((item) => (
                      <li key={item.id} className="flex min-w-0 items-center gap-2 rounded-[9px]
                        border border-gre-border bg-gre-canvas px-3 py-2">
                        <button type="button" aria-haspopup="dialog"
                          onClick={() => {
                            setPreviewAttachment(item);
                            attachmentPreviewRef.current?.showModal();
                          }}
                          className="min-w-0 flex-1 rounded-sm text-left text-sm font-medium wrap-anywhere
                            hover:text-gre-accent hover:underline hover:underline-offset-2
                            focus-visible:outline-2 focus-visible:outline-gre-accent">
                          {item.originalFilename || `증빙 #${item.id}`}
                        </button>
                        {canEdit && (
                          <button type="button"
                            className="shrink-0 rounded-md px-2 py-1 text-xs text-gre-muted
                              hover:bg-white hover:text-red-700 focus-visible:outline-2
                              focus-visible:outline-gre-accent disabled:opacity-50"
                            aria-label={`${item.originalFilename || `증빙 #${item.id}`} 제거`}
                            disabled={Boolean(action)} onClick={() => handleRemoveAttachment(item.id)}>
                            제거
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-[9px] border border-dashed border-gre-border
                    bg-gre-canvas px-3 py-3 text-sm text-gre-muted">
                    {canEdit && availableEvidences.length === 0
                      ? '첨부할 사건 증빙이 없어요.' : '첨부된 파일이 없어요.'}
                  </p>
                )}
                {canEdit && addableEvidences.length > 0 && (
                  <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2">
                    <div className="relative min-w-0">
                      <select className="gre-draft-evidence-select gre-field h-10 min-w-0 appearance-none truncate py-0! pr-8!
                          disabled:opacity-50"
                        aria-label="추가할 첨부파일 선택"
                        value={selectedEvidenceId} disabled={Boolean(action)}
                        onChange={(event) => setSelectedEvidenceId(event.target.value)}>
                        <option value="" disabled hidden>첨부할 증빙 선택</option>
                        {addableEvidences.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.originalFilename || `증빙 #${item.id}`}
                          </option>
                        ))}
                      </select>
                      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3
                        size-1.5 -translate-y-1/2 rotate-45 border-r border-b border-current text-gre-muted" />
                    </div>
                    <button type="button" onClick={handleAddAttachment}
                      disabled={Boolean(action) || !selectedEvidenceId}
                      className="gre-button h-10 whitespace-nowrap">
                      추가
                    </button>
                  </div>
                )}
                {canEdit && hasUnsavedAttachments && (
                  <p role="status" className="text-xs text-gre-muted">
                    저장 또는 승인하면 반영돼요.
                  </p>
                )}
              </div>
            </EmailDraftCard>
            <div inert={!canEdit}
              className={`min-w-0 transition-[opacity,display] transition-discrete duration-200
                ease-out motion-reduce:transition-none @min-[640px]:sticky
                @min-[640px]:top-[var(--email-draft-sticky-top)]
                ${canEdit ? 'block opacity-100 starting:opacity-0' : 'hidden opacity-0'}`}>
              <EmailDraftCard title="AI 초안 다듬기" collapsible defaultExpanded
                headerAction={<EmailDraftHistory draftId={draftId} revisionId={revisionId} />}>
                <div>
                  <label className="gre-label">수정할 내용을 입력하세요.
                    <textarea ref={instructionsRef} className="gre-field min-h-24 border-gre-accent/30 focus:border-gre-accent"
                      value={instructions} onChange={(event) => setInstructions(event.target.value)}
                      onKeyDown={handleInstructionsKeyDown} maxLength={2000} required
                      disabled={Boolean(action) || !canRevise} />
                  </label>
                  <div role="group" aria-label="빠른 수정 가이드" className="mt-2 flex flex-nowrap gap-1 overflow-x-auto p-0.5">
                    {REVISION_GUIDES.map(({ label, instruction }) => {
                      const nextInstructions = [instructions.trim(), instruction].filter(Boolean).join('\n');
                      return (
                        <button key={label} type="button"
                          onClick={() => {
                            shouldFocusInstructions.current = true;
                            setInstructions(nextInstructions);
                          }}
                          disabled={Boolean(action) || !canRevise
                            || instructions.includes(instruction) || nextInstructions.length > 2000}
                          className="rounded-full border border-gre-border px-1.5 py-1 text-[11px] whitespace-nowrap
                            text-gre-muted hover:border-gre-accent/40 hover:bg-gre-selection
                            hover:text-gre-accent focus-visible:outline-2 focus-visible:outline-gre-accent
                            disabled:opacity-50">
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex items-center justify-end gap-2">
                    {previousAiContent && (
                      <button type="button" onClick={handleUndoAiRevision} disabled={Boolean(action)}
                        className="rounded px-2 py-2 text-xs text-gre-muted hover:text-gre-accent
                          focus-visible:outline-2 disabled:opacity-50">
                        AI 수정 되돌리기
                      </button>
                    )}
                    {revisionError && (
                      <p role="alert" className="min-w-0 text-right text-sm text-red-700 wrap-anywhere">
                        {revisionError}
                      </p>
                    )}
                    <DraftActionIcon action="revise" onClick={handleRevisionSubmit}
                      disabled={Boolean(action) || !canRevise || !instructions.trim()}
                      label={action === 'revise' ? '초안 수정 중…' : '수정 요청 보내기'} />
                  </div>
                  {canEdit && !canRevise && <p className="mt-3 text-sm">제목과 본문을 입력해 주세요.</p>}
                </div>
                {assistantMessage && (
                  <div className="mt-3 rounded-xl border border-gre-accent/30 bg-gre-selection p-4 text-sm wrap-anywhere" role="status">
                    <p className="mb-2 text-xs font-semibold text-gre-accent">AI 수정 도우미</p>
                    <p className="whitespace-pre-wrap">{assistantMessage}</p>
                  </div>
                )}
              </EmailDraftCard>
            </div>
          </div>
        )}
      </div>
      <dialog ref={attachmentPreviewRef} aria-labelledby={attachmentPreviewTitleId}
        onClose={() => setPreviewAttachment(null)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right
            || event.clientY < bounds.top || event.clientY > bounds.bottom) {
            event.currentTarget.close();
          }
        }}
        className="fixed inset-0 m-auto max-h-[84dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto
          rounded-2xl bg-white p-5 text-gre-text shadow-xl backdrop:bg-black/60">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={attachmentPreviewTitleId} className="min-w-0 text-base font-semibold wrap-anywhere">
            {previewAttachment?.originalFilename || '첨부 사진 미리보기'}
          </h2>
          <button type="button" className="gre-button" autoFocus
            onClick={() => attachmentPreviewRef.current?.close()}>
            닫기
          </button>
        </div>
        {previewAttachment && draft && (
          <EmailDraftAttachmentPhoto key={previewAttachment.id} caseId={draft.caseId}
            evidenceId={previewAttachment.id} filename={previewAttachment.originalFilename} />
        )}
      </dialog>
    </ConceptPage>
  );
}
