'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ConceptLink } from '@/components/ui/ConceptLayout';

import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { httpClient } from '@/lib/api/httpClient';
import { hasCaseLifecycleActions } from '../caseDisplay';
import { formatTimelineDate } from '../caseTimelineEntries';

export default function CaseLifecycleActions({ caseId, status, messageId, nextAction, className = 'mt-4' }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [replyCandidates, setReplyCandidates] = useState(null);

  async function fetchReplyCandidates(tokens = [null]) {
    const { data } = await httpClient(`/api/cases/${encodeURIComponent(caseId)}/replies/threads`, {
      params: { pageToken: tokens.at(-1) },
    });
    setReplyCandidates({ ...data, tokens });
  }

  async function searchReplies(tokens) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fetchReplyCandidates(tokens);
    } catch (failure) {
      setError(getApiErrorMessage(failure, 'Gmail 답신 목록을 불러오지 못했어요.'));
    } finally {
      setBusy(false);
    }
  }

  async function submit(action, data, success) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await httpClient(`/api/cases/${encodeURIComponent(caseId)}/${action}`, {
        method: 'POST', data,
      });
      if (action === 'replies/analyze') {
        router.push(`/cases/detail?id=${encodeURIComponent(caseId)}`);
      } else if (action === 'replies/check') {
        if (result.status === 204) {
          setNotice('자동으로 연결할 답신이 없어요. 아래 Gmail 검색 결과에서 직접 선택해 주세요.');
          await fetchReplyCandidates();
        } else {
          setNotice('답신을 불러와 분석을 요청했어요.');
          router.refresh();
        }
      } else {
        setNotice(success);
        router.refresh();
      }
    } catch (failure) {
      setError(getApiErrorMessage(failure, '사건 상태를 갱신하지 못했어요.'));
    } finally {
      setBusy(false);
    }
  }

  if (!hasCaseLifecycleActions(status)) return null;
  const showReplyQuestion = status === 'IN_PROGRESS' && !messageId
    && nextAction !== 'REQUEST_REFUND_CONFIRMATION';
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showReplyQuestion && <p className="text-sm font-medium leading-6">판매자 답신을 받았나요?</p>}
        {!messageId && !showReplyQuestion && status !== 'RESOLVED' && (
          <p className="text-sm font-medium leading-6">결제수단에서 환불을 확인했나요?</p>
        )}
        <div className="gre-case-action-buttons ml-auto flex flex-wrap items-center justify-end gap-2">
          {messageId ? (
            <button type="button" className="gre-button gre-button-primary" disabled={busy}
              onClick={() => submit('replies/analyze', { messageId })}>이 회신 분석</button>
          ) : status === 'RESOLVED' ? (
            <button type="button" className="gre-button" disabled={busy}
              onClick={() => submit('close', undefined, '사건을 종료했어요.')}>사건 종료</button>
          ) : showReplyQuestion ? (
            <>
              <button type="button" className="gre-button gre-button-primary" disabled={busy}
                onClick={() => submit('replies/check')}>
                {busy ? 'Gmail에서 답신 조회 중…' : '네, 답신을 확인할게요'}
              </button>
              <button type="button" className="gre-button" disabled={busy}
                onClick={() => searchReplies()}>Gmail에서 직접 찾기</button>
              <ConceptLink href={{ pathname: '/cases/detail/timeline', query: { id: caseId } }}>
                타임라인 보기
              </ConceptLink>
            </>
          ) : (
            <>
              <button type="button" className="gre-button gre-button-primary" disabled={busy}
                onClick={() => submit('refund-confirmation', { refunded: true }, '환불 완료를 기록했어요.')}>
                환불받았어요
              </button>
              <button type="button" className="gre-button" disabled={busy}
                onClick={() => submit('refund-confirmation', { refunded: false }, '환불 확인 메일 초안을 준비했어요.')}>
                미환불 확인 메일 초안 만들기
              </button>
            </>
          )}
        </div>
      </div>
      {notice && <p role="status" className="mt-2 text-sm">{notice}</p>}
      {showReplyQuestion && replyCandidates && (
        <div className="mt-3 grid gap-2">
          {replyCandidates.messages.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" aria-label="판매자 Gmail 답신 검색 결과">
                <thead className="border-b border-gre-border">
                  <tr>
                    <th scope="col" className="p-2">제목</th>
                    <th scope="col" className="p-2">보낸 사람</th>
                    <th scope="col" className="p-2">받은 시각</th>
                    <th scope="col" className="p-2">작업</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gre-border">
                  {replyCandidates.messages.map((message) => (
                    <tr key={message.messageId}>
                      <td className="wrap-anywhere p-2">{message.subject || '제목 없음'}</td>
                      <td className="wrap-anywhere p-2">{message.from || '발신자 미상'}</td>
                      <td className="whitespace-nowrap p-2">
                        <time dateTime={message.receivedAt ?? undefined}>{formatTimelineDate(message.receivedAt)}</time>
                      </td>
                      <td className="p-2">
                        <button type="button" className="gre-button whitespace-nowrap" disabled={busy}
                          aria-label={`${message.subject || '제목 없는 메일'} 분석`}
                          onClick={() => submit(
                            'replies/threads', { threadId: message.threadId, messageId: message.messageId },
                            '선택한 답신의 분석을 요청했어요.',
                          )}>이 답신 분석</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="text-sm text-gre-muted">판매자에게 받은 메일을 찾지 못했어요.</p>}
          {(replyCandidates.tokens.length > 1 || replyCandidates.nextPageToken) && (
            <nav className="flex items-center gap-2" aria-label="답신 검색 페이지">
              <button type="button" className="gre-button" disabled={busy || replyCandidates.tokens.length === 1}
                onClick={() => searchReplies(replyCandidates.tokens.slice(0, -1))}>이전</button>
              <span aria-current="page" className="text-sm">{replyCandidates.tokens.length} 페이지</span>
              <button type="button" className="gre-button" disabled={busy || !replyCandidates.nextPageToken}
                onClick={() => searchReplies([...replyCandidates.tokens, replyCandidates.nextPageToken])}>다음</button>
            </nav>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
