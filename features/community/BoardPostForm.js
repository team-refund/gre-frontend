'use client';

import { COMMUNITY_CONTENT_WIDTH, COMMUNITY_DETAIL_GRID } from './communityLayout';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptCard, ConceptPage } from '@/components/ui/ConceptLayout';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import {
  generatePostDraft,
  getMyCase,
  getMyCases,
  getPost,
  polishPostDraft,
  savePost,
} from './api/posts';
import { getCaseStatusLabel } from '@/features/cases/caseDisplay';
import { BOARDS } from './boards';

const TYPES = { 'free-posts': 'free', 'question-posts': 'questions', 'dispute-posts': 'disputes' };
const WRITING_REQUESTS = [
  ['자연스럽게', '문장을 자연스럽게 다듬어 주세요.'],
  ['더 짧게', '핵심만 남겨 더 짧게 정리해 주세요.'],
  ['문단 정리', '내용에 맞게 문단을 나눠 주세요.'],
];
const MAX_LENGTHS = { title: 255, merchantName: 255, purchaseSite: 500 };
const DEFAULT_POST_VALUES = {
  resolutionStatus: 'IN_PROGRESS',
  questionCategory: '환불·반품',
  disputeType: '미배송',
};
const DAMAGE_TYPES = [
  '미배송', '배송 지연', '상품 불량·파손', '상품 설명과 다름', '오배송·누락',
  '반품·환불 거부', '환불 지연', '중복·과다 결제', '기타',
];

const CASE_DAMAGE_TYPES = {
  REFUND_DELAY: '환불 지연',
  REFUND_NOT_PROCESSED: '환불 지연',
  DUPLICATE_CHARGE: '중복·과다 결제',
  PAYMENT_CORRECTION: '중복·과다 결제',
};

export default function BoardPostForm({ slug, postId, embedded = false, initialPost, onSaved, onCancel }) {
  const router = useRouter();
  const board = BOARDS.find((item) => item.slug === slug) ?? BOARDS[0];
  const [values, setValues] = useState(initialPost ?? null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [casePage, setCasePage] = useState(null);
  const [isCasePickerOpen, setIsCasePickerOpen] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [isLoadingCases, setIsLoadingCases] = useState(false);
  const [caseMessage, setCaseMessage] = useState('');
  const [draft, setDraft] = useState(null);
  const [isDraftPreviewOpen, setIsDraftPreviewOpen] = useState(false);
  const [revisionInstructions, setRevisionInstructions] = useState('');
  const [polishTurns, setPolishTurns] = useState([]);
  const [polishInstructions, setPolishInstructions] = useState('');
  const [polishMessage, setPolishMessage] = useState('');
  const [polishPreview, setPolishPreview] = useState(null);
  const polishLogRef = useRef(null);
  const bodyInputRef = useRef(null);
  const writingFormRef = useRef(null);
  const panelAnchorRef = useRef(null);
  const assistantPanelRef = useRef(null);
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false);
  const isCaseBusy = isLoadingCases || isGeneratingDraft;
  const currentBody = values?.content ?? '';
  const previewContent = selectedCaseId
    ? (draft?.isApplied ? '' : draft?.content)
    : polishPreview;
  const selectedCase = casePage?.cases.find((item) => String(item.id) === selectedCaseId);
  const caseDraftContent = draft?.isApplied ? currentBody : draft?.content;
  const lastPolishTurn = polishTurns.at(-1);
  const polishSource = lastPolishTurn?.sourceBody === currentBody
    ? lastPolishTurn.content : currentBody;
  const isFormReady = values !== null;

  useEffect(() => {
    const panel = assistantPanelRef.current;
    if (!panel) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let previousScroll = window.scrollY;
    let offset = 0;

    function settle() {
      offset *= 0.9695;
      if (Math.abs(offset) < 0.1) offset = 0;
      panel.style.setProperty('--assistant-drift', `${offset}px`);
      frame = offset ? requestAnimationFrame(settle) : 0;
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      offset = 0;
      panel.style.setProperty('--assistant-drift', '0px');
      previousScroll = window.scrollY;
    }

    function followScroll() {
      const delta = window.scrollY - previousScroll;
      previousScroll = window.scrollY;
      if (reducedMotion.matches || panel.contains(document.activeElement)
          || getComputedStyle(panel).position !== 'fixed') {
        reset();
        return;
      }
      // 현재 이동값을 제외한 기본 위치에서 화면 위아래 여유만큼 이동 허용
      const bounds = panel.getBoundingClientRect();
      const baseTop = bounds.top - offset;
      const minimumOffset = Math.min(0, 16 - baseTop);
      const maximumOffset = Math.max(0, window.innerHeight - 16 - baseTop - bounds.height);
      offset = Math.max(minimumOffset, Math.min(maximumOffset, offset - delta * 0.12));
      panel.style.setProperty('--assistant-drift', `${offset}px`);
      if (!frame) frame = requestAnimationFrame(settle);
    }

    window.addEventListener('scroll', followScroll, { passive: true });
    window.addEventListener('resize', reset);
    reducedMotion.addEventListener('change', reset);
    panel.addEventListener('focusin', reset);
    return () => {
      window.removeEventListener('scroll', followScroll);
      window.removeEventListener('resize', reset);
      reducedMotion.removeEventListener('change', reset);
      panel.removeEventListener('focusin', reset);
      reset();
    };
  }, [isFormReady]);

  useEffect(() => {
    const anchor = panelAnchorRef.current;
    if (!anchor) return;

    function updatePanelTop() {
      const formTop = anchor.getBoundingClientRect().top + window.scrollY;
      const lowestTop = Math.max(16, window.innerHeight - 360);
      anchor.style.setProperty('--writing-panel-top', `${Math.min(formTop, lowestTop)}px`);
      const formHeight = writingFormRef.current?.getBoundingClientRect().height;
      if (formHeight) {
        anchor.style.setProperty('--writing-panel-height', `${Math.max(360, formHeight)}px`);
      }
    }

    updatePanelTop();
    const observer = new ResizeObserver(updatePanelTop);
    observer.observe(anchor.parentElement);
    if (writingFormRef.current) observer.observe(writingFormRef.current);
    window.addEventListener('resize', updatePanelTop);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePanelTop);
    };
  }, [isFormReady, postId]);

  useEffect(() => {
    const log = polishLogRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [polishTurns, selectedCaseId]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = initialPost ?? (postId ? await getPost(TYPES[board.slug], postId)
          : { ...DEFAULT_POST_VALUES });
        if (active) setValues(data);
      } catch {
        if (active) setMessage('게시글을 불러오지 못했습니다.');
      }
    }
    load();
    return () => { active = false; };
  }, [board.slug, postId, initialPost]);
  async function handleLoadCases(page = 0) {
    setIsCasePickerOpen(true);
    setIsLoadingCases(true);
    setCaseMessage('');
    try {
      const data = await getMyCases(page);
      setCasePage(data);
      setSelectedCaseId('');
      setDraft(null);
      setRevisionInstructions('');
      if (data.cases.length === 0) setCaseMessage('등록된 사건이 없습니다.');
    } catch {
      setCaseMessage('내 사건을 불러오지 못했습니다. 로그인 상태를 확인하고 다시 시도해 주세요.');
    } finally {
      setIsLoadingCases(false);
    }
  }

  function handleCloseCasePicker() {
    setIsCasePickerOpen(false);
    setCasePage(null);
    setSelectedCaseId('');
    setDraft(null);
    setRevisionInstructions('');
    setCaseMessage('');
  }

  function handleResetForm() {
    if (isCaseBusy || isSaving) return;
    setValues({ ...DEFAULT_POST_VALUES });
    setFieldErrors({});
    setMessage('');
    setPolishTurns([]);
    setPolishPreview(null);
    setPolishInstructions('');
    setPolishMessage('');
    handleCloseCasePicker();
  }

  async function handleGenerateDraft(revision) {
    if (!selectedCaseId || isCaseBusy || isSaving) return;
    const boardType = TYPES[board.slug];
    setIsGeneratingDraft(true);
    setCaseMessage('');
    try {
      const content = await generatePostDraft(selectedCaseId, boardType, revision);
      const isApplied = !revision && !bodyInputRef.current?.value.trim();
      if (isApplied) {
        setValues((previous) => ({ ...previous, content }));
        setFieldErrors((errors) => ({ ...errors, content: '' }));
        setCaseMessage('AI 초안을 본문에 작성했습니다.');
      }
      setDraft({ content, isApplied });
      setIsDraftPreviewOpen(false);
      setRevisionInstructions('');
    } catch (error) {
      setCaseMessage(error.code === 'COMMUNITY_POST_DRAFT_SOURCE_NOT_READY'
        ? '사건 요약이 아직 준비되지 않았습니다. 분석 완료 후 다시 시도해 주세요.'
        : error.code === 'COMMUNITY_POST_DRAFT_GENERATION_FAILED'
          ? '게시글 초안을 처리하지 못했습니다. 다시 시도해 주세요.'
          : getApiErrorMessage(error, '게시글 초안을 작성하지 못했습니다.'));
    } finally {
      setIsGeneratingDraft(false);
    }
  }

  async function handlePolishDraft(event) {
    event.preventDefault();
    const instructions = polishInstructions.trim();
    if (!currentBody.trim() || !instructions || selectedCaseId || isCaseBusy || isSaving) return;
    const boardType = TYPES[board.slug];
    setIsGeneratingDraft(true);
    setPolishMessage('');
    try {
      const { content, summary } = await polishPostDraft(boardType, polishSource, instructions);
      setPolishTurns((turns) => [...turns, { instructions, content, summary, sourceBody: currentBody }]);
      setPolishPreview(content);
      setIsDraftPreviewOpen(true);
      setPolishInstructions('');
    } catch (error) {
      setPolishMessage(getApiErrorMessage(error, '본문을 다듬지 못했습니다. 다시 시도해 주세요.'));
    } finally {
      setIsGeneratingDraft(false);
    }
  }

  function handleReviseDraft() {
    const instructions = revisionInstructions.trim();
    if (!caseDraftContent?.trim() || !instructions) return;
    return handleGenerateDraft({ currentContent: caseDraftContent, instructions });
  }

  function applyAiContent(content) {
    if (!content || isCaseBusy || isSaving) return false;
    setValues((previous) => ({ ...previous, content }));
    setFieldErrors((errors) => ({ ...errors, content: '' }));
    return true;
  }

  function handleApplyDraft() {
    if (!selectedCaseId) {
      if (applyAiContent(polishPreview)) {
        setPolishPreview(null);
        setPolishMessage('본문에 적용했습니다.');
      }
      return;
    }
    if (!applyAiContent(caseDraftContent)) return;
    setDraft((previous) => ({ ...previous, isApplied: true }));
    setCaseMessage('미리보기 내용을 본문에 적용했습니다.');
  }

  async function handleImportCase() {
    if (!selectedCaseId || isCaseBusy) return;
    setIsLoadingCases(true);
    setCaseMessage('');
    try {
      const isQuestion = board.slug === 'question-posts';
      const data = await getMyCase(selectedCaseId);
      setValues((previous) => {
        if (isQuestion) {
          return { ...previous, questionCategory: '환불·반품' };
        }
        return {
          ...previous,
          merchantName: data.merchantName ?? '',
          purchaseSite: data.purchaseSite ?? '',
          disputeType: CASE_DAMAGE_TYPES[data.caseType] ?? '기타',
          resolutionStatus: ['RESOLVED', 'CLOSED'].includes(data.status) ? 'RESOLVED' : 'IN_PROGRESS',
        };
      });
      setCaseMessage('사건 정보를 입력했습니다.');
    } catch {
      setCaseMessage('사건 정보를 불러오지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setIsLoadingCases(false);
    }
  }
  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
    if (event.target.value.trim()) {
      setFieldErrors((errors) => ({ ...errors, [event.target.name]: '' }));
    }
  }
  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving || isCaseBusy) return;
    const errors = {};
    if (!values.title?.trim()) errors.title = '제목을 입력해 주세요.';
    if (!values.content?.trim()) errors.content = '내용을 입력해 주세요.';
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setIsSaving(true);
    try {
      const saved = await savePost(TYPES[board.slug], postId, values);
      if (onSaved) {
        onSaved(values);
        return;
      }
      router.push(`/community/${board.slug}/detail?postId=${saved.postId}`);
    } catch {
      setMessage('저장하지 못했습니다. 작성 권한과 입력 내용을 확인해 주세요.');
    } finally {
      setIsSaving(false);
    }
  }
  const fields = [['title', '제목'], ['content', '내용']];
  if (board.slug === 'question-posts') fields.push(['questionCategory', '질문 분류']);
  if (board.slug === 'dispute-posts') {
    fields.push(['merchantName', '판매자'], ['purchaseSite', '구매 사이트'],
      ['disputeType', '피해 유형'], ['resolutionStatus', '해결 상태']);
  }
  // 상세 화면과 같은 순서로 배치해 편집 전환 시 위치 변화를 줄입니다.
  const displayFields = embedded
    ? [fields[0], ...fields.slice(2), fields[1]] : fields;
  const showDraftPanel = true;
  const supportsCaseDraft = board.slug !== 'free-posts';

  const Page = embedded ? EmbeddedPostForm : ConceptPage;
  return (
    <Page community
      contentWidth={COMMUNITY_CONTENT_WIDTH}
      title={`${board.title} ${postId ? '수정' : '글쓰기'}`}
      navigation={<Link href={`/community/${board.slug}`}
        className="text-sm text-gre-muted hover:text-gre-accent hover:underline">← 목록으로</Link>}>
      {!postId && (
        <nav aria-label="게시판 분류" className="mb-6 flex flex-wrap gap-2">
          {BOARDS.map((item) => (
            <Link key={item.slug} href={`/community/create-post?board=${item.slug}`}
              aria-current={item.slug === board.slug ? 'page' : undefined}
              className={item.slug === board.slug ? 'gre-button gre-button-primary' : 'gre-button'}>
              {item.title}
            </Link>
          ))}
        </nav>
      )}
      {values && (
        <div className={showDraftPanel ? COMMUNITY_DETAIL_GRID : ''}>
          <form ref={writingFormRef} className="min-w-0" onSubmit={handleSubmit} noValidate>
            <ConceptCard>
              {displayFields.map(([name, label]) => (
                <Fragment key={name}>
                  {name === 'content' && previewContent && (
                    <section aria-labelledby="case-draft-preview-title"
                      className="mb-4 rounded-lg border border-gre-border bg-gre-accent/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id="case-draft-preview-title" className="text-sm font-semibold">
                          {selectedCaseId ? 'AI 초안이 준비됐어요' : '다듬은 본문이 준비됐어요'}
                        </h2>
                        <button type="button" className="gre-button"
                          aria-expanded={isDraftPreviewOpen} aria-controls="case-draft-preview"
                          onClick={() => setIsDraftPreviewOpen((open) => !open)}>
                          {isDraftPreviewOpen ? '접기' : '보기'}
                        </button>
                      </div>
                      <div id="case-draft-preview" hidden={!isDraftPreviewOpen}>
                        <p className="mt-3 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
                            {previewContent}
                        </p>
                        <button type="button" className="gre-button mt-3" onClick={handleApplyDraft}
                          disabled={isCaseBusy || isSaving}>본문에 적용</button>
                      </div>
                    </section>
                  )}
                  <label className={embedded && name === 'questionCategory'
                    ? 'mb-4 flex min-h-7 flex-wrap items-center gap-2 text-xs text-gre-muted'
                    : embedded && name === 'content'
                      ? 'mt-4 block min-w-0'
                      : `gre-label mb-4 ${embedded && name !== 'title' && name !== 'content' ? 'max-w-sm' : ''}`}>
                    <span className={embedded && (name === 'title' || name === 'content') ? 'sr-only' : ''}>{label}</span>
                    {name === 'disputeType' ? (
                      <select className={`gre-field ${embedded ? 'min-h-8 w-auto bg-gre-canvas/50 py-1 text-xs' : ''}`} name={name} value={values[name] ?? ''}
                        onChange={handleChange} disabled={isSaving}>
                        <option value="" disabled>피해 유형 선택</option>
                        {values[name] && !DAMAGE_TYPES.includes(values[name]) && (
                          <option value={values[name]}>{values[name]}</option>
                        )}
                        {DAMAGE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                    ) : name === 'questionCategory' ? (
                      <select className={embedded
                        ? 'h-7 w-auto rounded-md border border-gre-border bg-gre-canvas/50 px-2 text-xs focus-visible:outline-gre-accent'
                        : 'gre-field'} name={name} value={values[name] ?? ''}
                        onChange={handleChange} disabled={isSaving}>
                        <option value="" disabled>질문 분류 선택</option>
                        {values[name] && !['환불·반품', '교환', '배송'].includes(values[name]) && (
                          <option value={values[name]}>{values[name]}</option>
                        )}
                        <option value="환불·반품">환불·반품</option>
                        <option value="교환">교환</option>
                        <option value="배송">배송</option>
                      </select>
                    ) : name === 'resolutionStatus' ? (
                      <select className={`gre-field ${embedded ? 'min-h-8 bg-gre-canvas/50 py-1 text-xs' : ''}`} name={name}
                        value={values[name] ?? 'IN_PROGRESS'} onChange={handleChange} disabled={isSaving}>
                        <option value="IN_PROGRESS">진행 중</option>
                        <option value="RESOLVED">해결 완료</option>
                      </select>
                    ) : name === 'content' ? (
                      <textarea ref={bodyInputRef}
                        className={embedded
                          ? 'block min-h-16 w-full field-sizing-content resize-none whitespace-pre-wrap wrap-anywhere rounded-sm border-0 bg-transparent p-0 text-sm font-normal leading-8 text-gre-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gre-accent/20'
                          : 'gre-field min-h-[400px] field-sizing-content resize-none'}
                        name={name} value={values[name] ?? ''}
                        aria-invalid={Boolean(fieldErrors[name])}
                        aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
                        onChange={handleChange} required disabled={isSaving} />
                    ) : (
                      <input className={embedded && name === 'title'
                        ? 'block w-full rounded-sm border-0 bg-transparent p-0 text-2xl font-bold leading-snug tracking-tight text-gre-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gre-accent/20'
                        : 'gre-field'} name={name} value={values[name] ?? ''}
                        maxLength={MAX_LENGTHS[name]}
                        aria-invalid={Boolean(fieldErrors[name])}
                        aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
                        onChange={handleChange} required={name === 'title'} disabled={isSaving} />
                    )}
                    {embedded && name === 'questionCategory' && (
                      <span className="font-normal">· 질문 상태: {values.questionStatus === 'RESOLVED' ? '답변완료' : '질문중'}</span>
                    )}
                    {fieldErrors[name] && (
                      <span id={`${name}-error`} role="alert" className="mt-1 block text-sm text-red-600">
                        {fieldErrors[name]}
                      </span>
                    )}
                  </label>
                  {embedded && name === 'title' && (
                    <div className="mb-5 flex min-h-[45px] flex-wrap items-center justify-between gap-2 border-b border-gre-border pb-4">
                      <p className="text-xs text-gre-muted">
                        작성자: {initialPost.authorId} · 조회: {initialPost.viewCount} ·{' '}
                        {new Date(initialPost.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
                      </p>
                      <div className="ml-auto flex items-center gap-2 text-xs text-gre-muted">
                        <button disabled={isSaving || isCaseBusy}
                          className="py-1 text-gre-accent hover:underline disabled:opacity-50">
                          {isSaving ? '저장 중' : '수정 완료'}
                        </button>
                        {onCancel && <>
                          <span aria-hidden="true">·</span>
                          <button type="button" onClick={onCancel} disabled={isSaving || isCaseBusy}
                            className="py-1 hover:underline disabled:opacity-50">취소</button>
                        </>}
                      </div>
                    </div>
                  )}
                </Fragment>
              ))}
              {!embedded && <div className="flex flex-wrap items-center gap-3">
                <button className={embedded
                  ? 'py-1 text-gre-accent hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent focus-visible:outline-offset-2 disabled:opacity-50'
                  : 'gre-button gre-button-primary'} disabled={isSaving || isCaseBusy}>
                  {isSaving ? '저장 중' : postId ? '수정 완료' : '저장'}
                </button>
                {embedded && onCancel && (
                  <>
                  <span aria-hidden="true" className="text-gre-muted">·</span>
                  <button type="button" className="py-1 text-gre-muted
                    hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent disabled:opacity-50"
                    disabled={isSaving || isCaseBusy} onClick={onCancel}>취소</button>
                  </>
                )}
                {!embedded && onCancel && (
                  <button type="button" className="gre-button" disabled={isSaving || isCaseBusy}
                    onClick={onCancel}>취소</button>
                )}
                {!postId && (
                  <button type="button" className="gre-button" onClick={handleResetForm}
                    disabled={isSaving || isCaseBusy}>입력 초기화</button>
                )}
              </div>}
            </ConceptCard>
          </form>
          {showDraftPanel && (
            <div ref={panelAnchorRef} className="min-w-0">
              <aside ref={assistantPanelRef} aria-label="AI 글쓰기 도우미"
                className="min-w-0 @4xl:fixed @4xl:top-[var(--writing-panel-top,72px)] @4xl:w-[320px]
                  @4xl:motion-safe:translate-y-[var(--assistant-drift,0px)]
                  @4xl:max-h-[min(var(--writing-panel-height,100dvh),calc(100dvh-var(--writing-panel-top,72px)-1rem))]">
                <section className="community-panel-transition flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-gre-border
                  @4xl:max-h-[min(var(--writing-panel-height,100dvh),calc(100dvh-var(--writing-panel-top,72px)-1rem))]
                  bg-white shadow-[0_8px_30px_rgb(41_63_135/7%)]">
                  <header className="flex h-[69px] shrink-0 items-center gap-3 border-b border-gre-border
                    bg-linear-to-br from-gre-selection to-white px-5 py-4">
                    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center
                      rounded-xl bg-gre-accent text-lg text-white">✦</span>
                    <h2 className="text-base font-bold tracking-tight">AI 글쓰기 도우미</h2>
                  </header>
                  <div className="flex min-h-0 min-w-0 flex-col p-4 [&>button]:shrink-0 [&>div]:shrink-0 [&>p]:shrink-0">
                    {selectedCase && !isCasePickerOpen ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-gre-canvas px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold"
                            title={selectedCase.title || selectedCase.merchantName}>
                            #{selectedCase.id} {selectedCase.title || selectedCase.merchantName}
                          </p>
                          <p className="mt-0.5 text-xs text-gre-muted">{getCaseStatusLabel(selectedCase.status)}</p>
                        </div>
                        <button type="button" className="shrink-0 rounded-md px-2 py-2 text-xs font-semibold
                          text-gre-accent hover:bg-gre-selection focus-visible:outline-2
                          focus-visible:outline-gre-accent disabled:opacity-50"
                          onClick={() => setIsCasePickerOpen(true)} disabled={isCaseBusy || isSaving}>
                          변경
                        </button>
                      </div>
                    ) : supportsCaseDraft && (
                      <button type="button" className="flex w-full items-center justify-between gap-2
                        rounded-xl border border-gre-border bg-gre-canvas px-3 py-2.5 text-left
                        text-sm font-semibold hover:bg-gre-selection focus-visible:outline-2
                        focus-visible:outline-gre-accent disabled:opacity-50" disabled={isCaseBusy || isSaving}
                        aria-expanded={isCasePickerOpen}
                        onClick={() => {
                          if (isCasePickerOpen) setIsCasePickerOpen(false);
                          else if (casePage) setIsCasePickerOpen(true);
                          else handleLoadCases();
                        }}>
                        {isLoadingCases ? '불러오는 중…' : isCasePickerOpen ? '사건 선택 닫기' : '내 사건 불러오기'}
                        <span aria-hidden="true" className="text-gre-muted">{isCasePickerOpen ? '−' : '+'}</span>
                      </button>
                    )}
                    {isCasePickerOpen && casePage?.cases.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-end gap-2">
                        <label className="gre-label w-full">사건 선택
                          <select className="gre-field" value={selectedCaseId}
                            onChange={(event) => {
                              setSelectedCaseId(event.target.value);
                              if (event.target.value) setIsCasePickerOpen(false);
                              setDraft(null);
                              setRevisionInstructions('');
                              setCaseMessage('');
                            }}
                            disabled={isCaseBusy || isSaving}>
                            <option value="">사건을 선택해 주세요.</option>
                            {casePage.cases.map((item) => (
                              <option key={item.id} value={item.id}>
                                #{item.id} {item.title || item.merchantName} · {getCaseStatusLabel(item.status)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                    {isCasePickerOpen && casePage && casePage.totalElements > casePage.size && (
                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button type="button" className="gre-button" disabled={casePage.page === 0 || isCaseBusy || isSaving}
                          onClick={() => handleLoadCases(casePage.page - 1)}>이전</button>
                        <span className="text-xs text-gre-muted">{casePage.page + 1} / {Math.ceil(casePage.totalElements / casePage.size)}</span>
                        <button type="button" className="gre-button"
                          disabled={(casePage.page + 1) * casePage.size >= casePage.totalElements || isCaseBusy || isSaving}
                          onClick={() => handleLoadCases(casePage.page + 1)}>다음</button>
                      </div>
                    )}
                    {selectedCaseId && !isCasePickerOpen && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button type="button" className="gre-button px-2.5 text-xs" onClick={handleImportCase}
                          disabled={isCaseBusy || isSaving}>정보 불러오기</button>
                        <button type="button" className="gre-button gre-button-primary px-2.5 text-xs"
                          onClick={() => handleGenerateDraft()}
                          disabled={isCaseBusy || isSaving}>
                          {isGeneratingDraft ? 'AI 처리 중…' : 'AI 초안 작성'}
                        </button>
                      </div>
                    )}
                    {caseMessage && (
                      <p role="status" className="mt-3 rounded-lg bg-gre-canvas px-3 py-2 text-xs leading-relaxed text-gre-text">
                        {caseMessage}
                      </p>
                    )}
                    {isCasePickerOpen && !casePage && caseMessage && !isLoadingCases && (
                      <button type="button" className="gre-button mt-2" disabled={isSaving}
                        onClick={() => handleLoadCases()}>다시 조회</button>
                    )}
                    {!selectedCaseId && (
                      <form className={`flex min-h-0 flex-col ${supportsCaseDraft ? 'mt-4' : ''}`}
                        onSubmit={handlePolishDraft}>
                        {polishTurns.length > 0 && (
                          <div ref={polishLogRef} role="log" aria-label="글 다듬기 대화"
                            className="mb-4 min-h-0 max-h-96 space-y-3 overflow-y-auto overscroll-contain pr-1">
                            {polishTurns.map(({ instructions, summary }, index) => (
                              <div key={index} className="space-y-2 text-sm">
                                <p aria-label="내 요청" className="ml-auto max-w-[88%] rounded-2xl
                                  rounded-br-sm bg-gre-selection px-3 py-2.5 leading-relaxed
                                  whitespace-pre-wrap wrap-anywhere">
                                  {instructions}
                                </p>
                                <div className="mr-4 rounded-2xl rounded-bl-sm bg-gre-canvas p-3">
                                  <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{summary}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="mb-2.5 flex shrink-0 flex-wrap gap-1.5" aria-label="빠른 수정 요청">
                          {WRITING_REQUESTS.map(([label, instruction]) => (
                            <button key={label} type="button" disabled={isCaseBusy || isSaving}
                              className="rounded-full border border-gre-border px-2.5 py-1.5 text-xs
                                font-medium text-gre-text hover:border-gre-accent/40 hover:bg-gre-selection
                                focus-visible:outline-2 focus-visible:outline-gre-accent disabled:opacity-50"
                              onClick={() => setPolishInstructions(instruction)}>{label}</button>
                          ))}
                        </div>
                        <div className="shrink-0 rounded-xl border border-gre-border bg-white p-2.5
                          focus-within:border-gre-accent/60 focus-within:ring-2 focus-within:ring-gre-accent/10">
                          <textarea aria-label="AI에게 요청하기" rows={2} value={polishInstructions}
                            className="block w-full resize-none px-1 py-1 text-sm outline-none placeholder:text-gre-muted"
                            placeholder="AI에게 어떻게 다듬을지 알려 주세요."
                            onChange={(event) => setPolishInstructions(event.target.value)}
                            disabled={isCaseBusy || isSaving} />
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="px-1 text-xs text-gre-muted" role="status">
                              {isGeneratingDraft ? '답변 작성 중…' : !currentBody.trim() ? '본문을 먼저 입력해 주세요.' : ''}
                            </span>
                            <button type="submit" className="ml-auto rounded-lg bg-gre-accent px-3 py-2
                              text-xs font-semibold text-white hover:brightness-95 focus-visible:outline-2
                              focus-visible:outline-gre-accent focus-visible:outline-offset-2 disabled:opacity-50"
                              disabled={!currentBody.trim() || !polishInstructions.trim() || isCaseBusy || isSaving}>
                              보내기
                            </button>
                          </div>
                        </div>
                        {polishMessage && <p role="status" className="mt-2 text-sm">{polishMessage}</p>}
                      </form>
                    )}
                  {selectedCaseId && !isCasePickerOpen && (
                      <div className="mt-4 rounded-xl border border-gre-border bg-gre-canvas p-3">
                      <div className="mb-2.5 flex flex-wrap gap-1.5" aria-label="빠른 수정 요청">
                        {WRITING_REQUESTS.map(([label, instruction]) => (
                          <button key={label} type="button" disabled={isCaseBusy || isSaving}
                            className="rounded-full border border-gre-border bg-white px-2.5 py-1.5 text-xs
                              font-medium text-gre-text hover:border-gre-accent/40 hover:bg-gre-selection
                              focus-visible:outline-2 focus-visible:outline-gre-accent disabled:opacity-50"
                            onClick={() => setRevisionInstructions(instruction)}>{label}</button>
                        ))}
                      </div>
                        <label className="grid gap-2 text-sm font-semibold">
                          수정 요청
                          <textarea className="gre-field resize-none" rows={2} value={revisionInstructions}
                            placeholder="예: 더 짧게 정리해 주세요."
                            onChange={(event) => setRevisionInstructions(event.target.value)}
                            disabled={isCaseBusy || isSaving} />
                        </label>
                        <button type="button" className="gre-button gre-button-primary mt-2"
                          onClick={handleReviseDraft}
                          disabled={isCaseBusy || isSaving || !caseDraftContent?.trim() || !revisionInstructions.trim()}>
                          수정 요청
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              </aside>
            </div>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </Page>
  );
}

function EmbeddedPostForm({ children }) {
  return <>{children}</>;
}
