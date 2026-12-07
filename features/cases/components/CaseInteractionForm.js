'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

import { httpClient } from '@/lib/api/httpClient';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { uploadCaseEvidence } from '../api/caseEvidenceApi';

import CaseRunEvents from './CaseRunEvents';

export default function CaseInteractionForm({ caseId, question, evidences, focusQuestion = false }) {
  const router = useRouter();
  const questionRef = useRef(null);
  useEffect(() => {
    const heading = questionRef.current;
    if (!focusQuestion || !heading) return;
    heading.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    heading.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'instant' : 'smooth' });
  }, [focusQuestion]);
  const [text, setText] = useState('');
  const [selection, setSelection] = useState('');
  const [evidenceIds, setEvidenceIds] = useState([]);
  const [uploadedEvidences, setUploadedEvidences] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadErrors, setUploadErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [acceptedRun, setAcceptedRun] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const options = Array.isArray(question.options) ? question.options : [];
  const isSelect = question.interactionType === 'SELECT';
  const isFile = question.interactionType === 'FILE_UPLOAD';
  const availableEvidences = [...new Map(
    [...(evidences ?? []), ...uploadedEvidences]
      .filter((item) => item.contentType?.startsWith('image/'))
      .map((item) => [item.id, item]),
  ).values()];
  const isFreeAnswer = question.interactionType === 'TEXT' || isFile;
  const canSubmit = isSelect ? selection !== ''
    : isFreeAnswer && (Boolean(text.trim()) || evidenceIds.length > 0);

  async function handleUpload(event) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = '';
    if (files.length === 0 || isUploading || isSubmitting) return;
    setIsUploading(true);
    setUploadErrors([]);
    const errors = [];
    try {
      for (const file of files) {
        if (!['image/jpeg', 'image/png'].includes(file.type) || file.size < 1
          || file.size > 10 * 1024 * 1024) {
          errors.push(`${file.name}: 파일당 10MB 이하의 JPG·PNG 사진을 선택해 주세요.`);
          continue;
        }
        try {
          const evidence = await uploadCaseEvidence(caseId, file);
          setUploadedEvidences((current) => [...current, evidence]);
          setEvidenceIds((current) => [...new Set([...current, evidence.id])]);
        } catch (error) {
          const message = !error?.status || error.status >= 500
            ? '등록 결과를 확인하지 못했어요. 증빙 목록을 먼저 확인해 주세요.'
            : getApiErrorMessage(error, '사진을 등록하지 못했어요.');
          errors.push(`${file.name}: ${message}`);
        }
      }
      setUploadErrors(errors);
      router.refresh();
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit() {
    if (!canSubmit || isSubmitting || isUploading || acceptedRun) return;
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
    <div className="mt-4 border-t border-gre-border pt-4">
      <h4 ref={questionRef} tabIndex={-1}
        className="mb-3 rounded-sm whitespace-pre-wrap font-semibold focus-visible:outline-2 focus-visible:outline-gre-accent">
        {question.prompt}
      </h4>
      {acceptedRun ? (
        <>
          <p role="status">답변이 접수되어 분석 중이에요.</p>
          <CaseRunEvents runId={acceptedRun} />
        </>
      ) : (
        <fieldset disabled={isSubmitting || isUploading} className="grid gap-3">
          {isFreeAnswer && (
            <p className="text-sm text-gre-muted">텍스트로 답하거나 사진을 첨부해 주세요. 둘 다 제출해도 됩니다.</p>
          )}
          {isFreeAnswer && (
            <textarea aria-label="추가 질문 답변" className="gre-field" rows={3}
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
          {isFreeAnswer && (
            <div>
              <label className="gre-label mb-3">새 증빙 사진 등록
                <input className="gre-field" type="file" multiple
                  accept="image/jpeg,image/png" onChange={handleUpload} />
              </label>
              {isUploading && <p role="status">사진을 등록하고 있어요.</p>}
              {uploadErrors.length > 0 && <ul role="alert" className="mb-3 text-sm text-red-700">
                {uploadErrors.map((message, index) => <li key={index}>{message}</li>)}
              </ul>}
              <p className="mb-2 text-sm font-semibold">등록된 증빙</p>
              {availableEvidences.length === 0 && (
                <p className="text-sm text-gre-muted">등록된 사진이 없어요.</p>
              )}
              <ul className="grid gap-2 sm:grid-cols-2">
                {availableEvidences.map((evidence) => {
                  const filename = evidence.filename ?? evidence.originalFilename ?? `증빙 ${evidence.id}`;
                  const fileUrl = `/api/cases/${encodeURIComponent(caseId)}/evidences/${encodeURIComponent(evidence.id)}/file`;
                  return (
                    <li key={evidence.id} className="rounded-lg border border-gre-border p-2 text-sm">
                      <a href={fileUrl} target="_blank" rel="noreferrer"
                        aria-label={`${filename} 원본 보기`}>
                        <Image unoptimized src={fileUrl} alt={filename} width={160} height={96}
                          className="mb-2 h-24 w-full rounded object-contain" />
                      </a>
                      <label className="flex items-start gap-2">
                        <input type="checkbox" checked={evidenceIds.includes(evidence.id)}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setEvidenceIds((current) => checked
                              ? [...current, evidence.id] : current.filter((id) => id !== evidence.id));
                          }} />
                        <span className="min-w-0 wrap-anywhere">{filename}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>

            </div>
          )}
          <button className="gre-button gre-button-primary justify-self-start" type="button" onClick={handleSubmit}
            disabled={!canSubmit || isUploading}>{isSubmitting ? '제출 중…' : '답변 보내기'}</button>
        </fieldset>
      )}
      {errorMessage && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage}</p>}
    </div>
  );
}
