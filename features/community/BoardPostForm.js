'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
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

export default function BoardPostForm({ slug, postId }) {
  const router = useRouter();
  const board = BOARDS.find((item) => item.slug === slug) ?? BOARDS[0];
  const [values, setValues] = useState(null);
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
  const polishLogRef = useRef(null);
  const bodyInputRef = useRef(null);
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false);
  const isCaseBusy = isLoadingCases || isGeneratingDraft;
  const currentBody = values?.content ?? '';
  const selectedCase = casePage?.cases.find((item) => String(item.id) === selectedCaseId);
  const caseDraftContent = draft?.isApplied ? currentBody : draft?.content;
  const lastPolishTurn = polishTurns.at(-1);
  const polishSource = lastPolishTurn?.sourceBody === currentBody
    ? lastPolishTurn.content : currentBody;

  useEffect(() => {
    const log = polishLogRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [polishTurns, selectedCaseId]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = postId ? await getPost(TYPES[board.slug], postId)
          : { ...DEFAULT_POST_VALUES };
        if (active) setValues(data);
      } catch {
        if (active) setMessage('게시글을 불러오지 못했습니다.');
      }
    }
    load();
    return () => { active = false; };
  }, [board.slug, postId]);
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
      const content = await polishPostDraft(boardType, polishSource, instructions);
      setPolishTurns((turns) => [...turns, { instructions, content, sourceBody: currentBody }]);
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
  const showDraftPanel = !postId;
  const supportsCaseDraft = board.slug !== 'free-posts';

  return (
    <ConceptPage community contentWidth={showDraftPanel ? "max-w-[1200px]" : "max-w-[960px]"} title={`${board.title} ${postId ? '수정' : '글쓰기'}`}>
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
        <div className={showDraftPanel ? "grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_380px]" : ""}>
          <form className="min-w-0" onSubmit={handleSubmit} noValidate>
            <ConceptCard>
              {fields.map(([name, label]) => (
                <Fragment key={name}>
                  {name === 'content' && draft && !draft.isApplied && (
                    <section aria-labelledby="case-draft-preview-title"
                      className="mb-4 rounded-lg border border-gre-border bg-gre-accent/5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 id="case-draft-preview-title" className="text-sm font-semibold">
                          AI 초안이 준비됐어요
                        </h2>
                        <button type="button" className="gre-button"
                          aria-expanded={isDraftPreviewOpen} aria-controls="case-draft-preview"
                          onClick={() => setIsDraftPreviewOpen((open) => !open)}>
                          {isDraftPreviewOpen ? '접기' : '보기'}
                        </button>
                      </div>
                      <div id="case-draft-preview" hidden={!isDraftPreviewOpen}>
                        <p className="mt-3 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">
                          {draft.content}
                        </p>
                        <button type="button" className="gre-button mt-3" onClick={handleApplyDraft}
                          disabled={isCaseBusy || isSaving}>본문에 적용</button>
                      </div>
                    </section>
                  )}
                  <label className="gre-label mb-4">{label}
                    {name === 'disputeType' ? (
                      <select className="gre-field" name={name} value={values[name] ?? ''}
                        onChange={handleChange} disabled={isSaving}>
                        <option value="" disabled>피해 유형 선택</option>
                        {values[name] && !DAMAGE_TYPES.includes(values[name]) && (
                          <option value={values[name]}>{values[name]}</option>
                        )}
                        {DAMAGE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                    ) : name === 'questionCategory' ? (
                      <select className="gre-field" name={name} value={values[name] ?? ''}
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
                      <select className="gre-field" name={name}
                        value={values[name] ?? 'IN_PROGRESS'} onChange={handleChange} disabled={isSaving}>
                        <option value="IN_PROGRESS">진행 중</option>
                        <option value="RESOLVED">해결 완료</option>
                      </select>
                    ) : name === 'content' ? (
                      <textarea ref={bodyInputRef} className="gre-field field-sizing-content min-h-48 resize-none"
                        name={name} value={values[name] ?? ''}
                        aria-invalid={Boolean(fieldErrors[name])}
                        aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
                        onChange={handleChange} required disabled={isSaving} />
                    ) : (
                      <input className="gre-field" name={name} value={values[name] ?? ''}
                        maxLength={MAX_LENGTHS[name]}
                        aria-invalid={Boolean(fieldErrors[name])}
                        aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
                        onChange={handleChange} required={name === 'title'} disabled={isSaving} />
                    )}
                    {fieldErrors[name] && (
                      <span id={`${name}-error`} role="alert" className="mt-1 block text-sm text-red-600">
                        {fieldErrors[name]}
                      </span>
                    )}
                  </label>
                </Fragment>
              ))}
              <button className="gre-button gre-button-primary" disabled={isSaving || isCaseBusy}>
                {isSaving ? '저장 중' : '저장'}
              </button>
              {!postId && (
                <button type="button" className="gre-button" onClick={handleResetForm}
                  disabled={isSaving || isCaseBusy}>입력 초기화</button>
              )}
              <ConceptLink href={`/community/${board.slug}`}>목록으로</ConceptLink>
            </ConceptCard>
          </form>
          {showDraftPanel && (
            <aside aria-label="AI 글쓰기 도우미"
              className="min-w-0 @4xl:top-4 @4xl:[@media(min-height:600px)]:sticky">
              <ConceptCard title="AI 글쓰기 도우미">
                <div className="min-w-0">
                  {selectedCase && !isCasePickerOpen ? (
                    <div className="flex items-center justify-between gap-3 border-b border-gre-border pb-3">
                      <span className="min-w-0 truncate text-sm font-medium"
                        title={selectedCase.title || selectedCase.merchantName}>
                        #{selectedCase.id} {selectedCase.title || selectedCase.merchantName}
                        {' · '}{getCaseStatusLabel(selectedCase.status)}
                      </span>
                      <button type="button" className="gre-button shrink-0"
                        onClick={() => setIsCasePickerOpen(true)} disabled={isCaseBusy || isSaving}>
                        변경
                      </button>
                    </div>
                  ) : supportsCaseDraft && <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="gre-button" disabled={isCaseBusy || isSaving}
                      aria-expanded={isCasePickerOpen}
                      onClick={() => {
                        if (isCasePickerOpen) setIsCasePickerOpen(false);
                        else if (casePage) setIsCasePickerOpen(true);
                        else handleLoadCases();
                      }}>
                      {isLoadingCases ? '불러오는 중…' : isCasePickerOpen ? '사건 선택 닫기' : '내 사건 불러오기'}
                    </button>
                  </div>}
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
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="gre-button" onClick={handleImportCase}
                        disabled={isCaseBusy || isSaving}>정보 불러오기</button>
                      <button type="button" className="gre-button" onClick={() => handleGenerateDraft()}
                        disabled={isCaseBusy || isSaving}>
                        {isGeneratingDraft ? 'AI 처리 중…' : 'AI 초안 작성'}
                      </button>
                    </div>
                  )}
                  {caseMessage && <p role="status" className="mt-2 text-sm">{caseMessage}</p>}
                  {isCasePickerOpen && !casePage && caseMessage && !isLoadingCases && (
                    <button type="button" className="gre-button mt-2" disabled={isSaving}
                      onClick={() => handleLoadCases()}>다시 조회</button>
                  )}
                  {!selectedCaseId && (
                    <form className={supportsCaseDraft ? 'mt-4' : undefined} onSubmit={handlePolishDraft}>
                      {polishTurns.length > 0 && (
                        <div ref={polishLogRef} role="log" aria-label="글 다듬기 대화"
                          className="mb-4 max-h-[clamp(8rem,calc(100dvh-25rem),24rem)] space-y-3 overflow-y-auto pr-1">
                          {polishTurns.map(({ instructions, content }, index) => (
                            <div key={index} className="space-y-2 text-sm">
                              <p className="ml-6 whitespace-pre-wrap wrap-anywhere rounded-lg bg-gre-accent/10 p-3">
                                {instructions}
                              </p>
                              <div className="mr-6 rounded-lg border border-gre-border p-3">
                                <p className="whitespace-pre-wrap wrap-anywhere">{content}</p>
                                <button type="button" className="gre-button mt-2"
                                  disabled={isCaseBusy || isSaving}
                                  onClick={() => {
                                    if (applyAiContent(content)) setPolishMessage('본문에 적용했습니다.');
                                  }}>본문에 적용</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      <label className="gre-label">
                        AI에게 요청하기
                        <textarea className="gre-field" rows={2} value={polishInstructions}
                          placeholder="예: 이 글을 더 자연스럽게 다듬어 줘."
                          onChange={(event) => setPolishInstructions(event.target.value)}
                          disabled={isCaseBusy || isSaving} />
                      </label>
                      {!currentBody.trim() && (
                        <p className="mt-2 text-xs text-gre-muted">본문에 메모나 내용을 입력해 주세요.</p>
                      )}
                      <button type="submit" className="gre-button mt-3"
                        disabled={!currentBody.trim() || !polishInstructions.trim() || isCaseBusy || isSaving}>
                        {isGeneratingDraft ? '답변 작성 중…' : '보내기'}
                      </button>
                      {polishMessage && <p role="status" className="mt-2 text-sm">{polishMessage}</p>}
                    </form>
                  )}
                  {draft && !isCasePickerOpen && (
                    <div className="mt-4 border-t border-gre-border pt-4">
                      <label className="gre-label">
                        수정 요청
                        <textarea className="gre-field" rows={2} value={revisionInstructions}
                          placeholder="예: 더 짧게 정리해 주세요."
                          onChange={(event) => setRevisionInstructions(event.target.value)}
                          disabled={isCaseBusy || isSaving} />
                      </label>
                      <button type="button" className="gre-button mt-3" onClick={handleReviseDraft}
                        disabled={isCaseBusy || isSaving || !caseDraftContent?.trim() || !revisionInstructions.trim()}>
                        수정 요청
                      </button>
                    </div>
                  )}
                </div>
              </ConceptCard>
            </aside>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </ConceptPage>
  );
}
