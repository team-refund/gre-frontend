'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { httpClient } from '@/lib/api/httpClient';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';

import CaseRunEvents from './CaseRunEvents';

export default function CaseInteractionForm({ caseId, question, evidences }) {
  const router = useRouter();
  const [text, setText] = useState('');
  const [selection, setSelection] = useState('');
  const [evidenceIds, setEvidenceIds] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedRun, setAcceptedRun] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const options = Array.isArray(question.options) ? question.options : [];
  const isText = question.interactionType === 'TEXT';
  const isSelect = question.interactionType === 'SELECT';
  const isFile = question.interactionType === 'FILE_UPLOAD';
  const canSubmit = isText ? Boolean(text.trim()) : isSelect ? selection !== '' : isFile && evidenceIds.length > 0;

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canSubmit || isSubmitting || acceptedRun) return;
    setIsSubmitting(true);
    setErrorMessage('');
    const option = options[Number(selection)];
    const response = isSelect
      ? (typeof option === 'object' && option !== null ? option.value : option)
      : text.trim();
    try {
      const { data } = await httpClient(
        `/api/cases/${caseId}/interactions/${question.interactionId}/answer`,
        { method: 'POST', data: { response, evidenceIds } },
      );
      setAcceptedRun(data.runId);
      router.refresh();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, '답변을 제출하지 못했어요. 입력 내용을 유지합니다.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 border-t border-gre-border pt-4">
      <h4 className="mb-3 whitespace-pre-wrap font-semibold">{question.prompt}</h4>
      {acceptedRun ? (
        <>
          <p role="status">답변이 접수되어 분석 중이에요.</p>
          <CaseRunEvents runId={acceptedRun} />
        </>
      ) : (
        <fieldset disabled={isSubmitting} className="grid gap-3">
          {isText && (
            <textarea aria-label="추가 질문 답변" className="gre-field" rows={3} required
              maxLength={10000} value={text} onChange={(event) => setText(event.target.value)} />
          )}
          {isSelect && (
            <select aria-label="추가 질문 선택" className="gre-field" required value={selection}
              onChange={(event) => setSelection(event.target.value)}>
              <option value="">선택해 주세요</option>
              {options.map((option, index) => (
                <option key={index} value={index}>
                  {typeof option === 'object' && option !== null ? option.label : String(option)}
                </option>
              ))}
            </select>
          )}
          {isFile && (
            <div>
              <p className="mb-2 text-sm text-gre-muted">등록된 증빙을 선택해 주세요. 새 파일 업로드는 준비 중이에요.</p>
              {evidences.map((evidence) => (
                <label key={evidence.id} className="mb-2 flex gap-2 text-sm">
                  <input type="checkbox" checked={evidenceIds.includes(evidence.id)}
                    onChange={(event) => setEvidenceIds((current) => event.target.checked
                      ? [...current, evidence.id] : current.filter((id) => id !== evidence.id))} />
                  {evidence.originalFilename}
                </label>
              ))}
            </div>
          )}
          <button className="gre-button gre-button-primary justify-self-start" type="submit"
            disabled={!canSubmit}>{isSubmitting ? '제출 중…' : '답변 보내기'}</button>
        </fieldset>
      )}
      {errorMessage && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage}</p>}
    </form>
  );
}
