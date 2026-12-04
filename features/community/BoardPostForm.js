'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getMyCase, getMyCases, getPost, savePost } from './api/posts';
import { getCaseStatusLabel } from '@/features/cases/caseDisplay';
import { BOARDS } from './boards';

const TYPES = { 'free-posts': 'free', 'question-posts': 'questions', 'dispute-posts': 'disputes' };
const MAX_LENGTHS = { title: 255, merchantName: 255, purchaseSite: 500 };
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
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [isLoadingCases, setIsLoadingCases] = useState(false);
  const [caseMessage, setCaseMessage] = useState('');
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = postId ? await getPost(TYPES[board.slug], postId)
          : { resolutionStatus: 'IN_PROGRESS', questionCategory: '환불·반품', disputeType: '미배송' };
        if (active) setValues(data);
      } catch {
        if (active) setMessage('게시글을 불러오지 못했습니다.');
      }
    }
    load();
    return () => { active = false; };
  }, [board.slug, postId]);
  async function handleLoadCases(page = 0) {
    setIsLoadingCases(true);
    setCaseMessage('');
    try {
      const data = await getMyCases(page);
      setCasePage(data);
      setSelectedCaseId('');
      if (data.cases.length === 0) setCaseMessage('등록된 사건이 없습니다. 직접 내용을 입력해 주세요.');
    } catch {
      setCaseMessage('내 사건을 불러오지 못했습니다. 로그인 상태를 확인하고 다시 시도해 주세요.');
    } finally {
      setIsLoadingCases(false);
    }
  }

  async function handleImportCase() {
    if (!selectedCaseId || isLoadingCases) return;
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
      setCaseMessage('사건 정보를 입력했습니다. 제목과 본문은 직접 작성해 주세요.');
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
    if (isSaving) return;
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
  return (
    <ConceptPage community contentWidth="max-w-[960px]" title={`${board.title} ${postId ? '수정' : '글쓰기'}`}>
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
      {values && <form onSubmit={handleSubmit} noValidate>
        <ConceptCard>
          {['dispute-posts', 'question-posts'].includes(board.slug) && !postId && (
            <div className="mb-6 border-b border-gre-border pb-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">내 사건에서 불러오기</h2>
                <button type="button" className="gre-button" disabled={isLoadingCases || isSaving}
                  onClick={() => handleLoadCases()}>
                  {isLoadingCases ? '불러오는 중…' : '내 사건 조회'}
                </button>
              </div>
              <p className="mt-2 text-xs text-gre-muted">
                {board.slug === 'question-posts'
                  ? '질문 분류를 환불·반품으로 설정합니다. 제목과 본문은 직접 작성해 주세요.'
                  : '판매자·구매 사이트·피해 유형·해결 상태를 입력합니다. 제목과 본문은 직접 작성해 주세요.'}
                {' '}공개할 내용은 등록 전에 확인해 주세요.
              </p>
              {casePage?.cases.length > 0 && (
                <div className="mt-3 flex items-end gap-3">
                  <label className="gre-label min-w-0 flex-1">사건 선택
                    <select className="gre-field" value={selectedCaseId}
                      onChange={(event) => setSelectedCaseId(event.target.value)}
                      disabled={isLoadingCases || isSaving}>
                      <option value="">사건을 선택해 주세요.</option>
                      {casePage.cases.map((item) => (
                        <option key={item.id} value={item.id}>
                          #{item.id} {item.title || item.merchantName} · {getCaseStatusLabel(item.status)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="gre-button" onClick={handleImportCase}
                    disabled={!selectedCaseId || isLoadingCases || isSaving}>정보 불러오기</button>
                </div>
              )}
              {casePage && casePage.totalElements > casePage.size && (
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button type="button" className="gre-button" disabled={casePage.page === 0 || isLoadingCases || isSaving}
                    onClick={() => handleLoadCases(casePage.page - 1)}>이전</button>
                  <span className="text-xs text-gre-muted">{casePage.page + 1} / {Math.ceil(casePage.totalElements / casePage.size)}</span>
                  <button type="button" className="gre-button"
                    disabled={(casePage.page + 1) * casePage.size >= casePage.totalElements || isLoadingCases || isSaving}
                    onClick={() => handleLoadCases(casePage.page + 1)}>다음</button>
                </div>
              )}
              {caseMessage && <p role="status" className="mt-2 text-sm">{caseMessage}</p>}
            </div>
          )}
          {fields.map(([name, label]) => (
            <label key={name} className="gre-label mb-4">{label}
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
                <textarea className="gre-field min-h-48" name={name} value={values[name] ?? ''}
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
          ))}
          <button className="gre-button gre-button-primary" disabled={isSaving || isLoadingCases}>
            {isSaving ? '저장 중' : '저장'}
          </button>
          <ConceptLink href={`/community/${board.slug}`}>목록으로</ConceptLink>
        </ConceptCard>
      </form>}
      {message && <p role="status">{message}</p>}
    </ConceptPage>
  );
}
