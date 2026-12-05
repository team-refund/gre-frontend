'use client';

import { useState } from 'react';

import { ConceptCard, ConceptLink } from '@/components/ui/ConceptLayout';

import { buildTimelineEntries, formatTimelineDate } from '../caseTimelineEntries';
import CaseEmailMessageCard from './CaseEmailMessageCard';

const TIMELINE_PATH = '/cases/detail/timeline';
const TIMELINE_CATEGORIES = [
  ['email', '이메일'],
  ['ai', 'AI 동작'],
  ['user', '사용자 동작'],
  ['status', '기타 상태 변경'],
];
const TIMELINE_TONES = {
  REGISTERED: 'bg-white text-gre-text ring-1 ring-inset ring-gre-border',
  ANALYZING: 'bg-yellow-100 text-yellow-800',
  NEED_USER_INFO: 'bg-red-100 text-red-800',
  WAITING_APPROVAL: 'bg-emerald-100 text-emerald-800',
  WAITING_SEND: 'bg-emerald-100 text-emerald-800',
  IN_PROGRESS: 'bg-violet-100 text-violet-800',
  WAITING_REFUND: 'bg-emerald-100 text-emerald-800',
  RESOLVED: 'bg-blue-100 text-blue-800',
  CLOSED: 'bg-blue-100 text-blue-800',
  OUTBOUND: 'bg-cyan-100 text-cyan-800',
  INBOUND: 'bg-teal-100 text-teal-800',
};

function getEmailDirectionLabel(direction) {
  if (direction === 'OUTBOUND') return '이메일 발송';
  if (direction === 'INBOUND') return '이메일 수신';
  return '이메일';
}

export default function CaseTimelineFeed({
  caseId,
  caseDetail,
  page,
  messages,
  previousMessages,
  selectedMessage,
  histories,
}) {
  const entries = buildTimelineEntries(caseDetail, messages.data, previousMessages?.data, page, histories?.data?.items);
  const [category, setCategory] = useState('all');
  const categories = TIMELINE_CATEGORIES.filter(([id]) =>
    entries.some((entry) => entry.category === id));
  const selectedCategory = categories.some(([id]) => id === category) ? category : 'all';
  const visibleEntries = selectedCategory === 'all' ? entries
    : entries.filter((entry) => entry.category === selectedCategory);
  const hasPreviousPage = Boolean(messages.data) && page > 0;
  const hasNextPage = messages.data && (page + 1) * messages.data.size < messages.data.total;

  function getTimelineHref({ targetPage = page, messageId } = {}) {
    const query = { id: caseId };
    if (targetPage > 0) query.page = targetPage;
    if (messageId !== undefined) query.messageId = messageId;
    return `${TIMELINE_PATH}?${new URLSearchParams(query)}`;
  }

  return (
    <>
      <ConceptCard title="사건 기록">
        {histories?.errorMessage && <p role="alert">{histories.errorMessage}</p>}
        {messages.errorMessage && <p role="alert">{messages.errorMessage}</p>}
        {categories.length > 1 && (
          <label className="gre-label mb-4 max-w-56">
            현재 페이지 기록 유형
            <select className="gre-field" value={selectedCategory}
              onChange={(event) => setCategory(event.target.value)}>
              <option value="all">전체</option>
              {categories.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        )}
        {entries.length === 0 ? (
          <p className="text-sm text-gre-muted">이 페이지에 표시할 기록이 없어요.</p>
        ) : (
          <ol className="relative ml-2 space-y-5 border-l-2 border-gre-border pl-5 text-sm sm:pl-8">
            {visibleEntries.map(({ status, label, date, message, historyId, description }) => {
              const tone = TIMELINE_TONES[message?.direction ?? status]
                ?? 'bg-white text-gre-text ring-1 ring-inset ring-gre-border';
              return (
                <li
                  key={message ? `email-${message.messageId}` : historyId ?? label}
                  className="relative rounded-lg border border-gre-border bg-white p-4"
                >
                  <span aria-hidden="true"
                    className={`absolute top-5 -left-[1.7rem] size-3 rounded-full ring-4 ring-white sm:-left-[2.45rem] ${tone}`}>
                    <span className="block size-full rounded-full bg-current" />
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className={`rounded-md px-2.5 py-1 font-semibold ${tone}`}>
                      {message ? getEmailDirectionLabel(message.direction) : label}
                    </p>
                    <time className="text-xs text-gre-muted" dateTime={date ?? undefined}>
                      {formatTimelineDate(date)}
                    </time>
                  </div>
                  {message && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="min-w-0 wrap-anywhere font-semibold">{message.subject || '제목 없음'}</p>
                      <ConceptLink href={getTimelineHref({ messageId: message.messageId })} scroll={false}>
                        이메일 보기
                      </ConceptLink>
                    </div>
                  )}
                  {description && (
                    <p className="mt-3 wrap-anywhere whitespace-pre-wrap">{description}</p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
        {(hasPreviousPage || hasNextPage) && (
          <nav className="mt-4 flex gap-3" aria-label="사건 기록 페이지">
            {hasPreviousPage && (
              <ConceptLink href={getTimelineHref({ targetPage: page - 1 })}>이전</ConceptLink>
            )}
            {hasNextPage && (
              <ConceptLink href={getTimelineHref({ targetPage: page + 1 })}>다음</ConceptLink>
            )}
          </nav>
        )}
      </ConceptCard>
      {selectedMessage && (
        <CaseEmailMessageCard
          caseId={caseId}
          caseStatus={caseDetail.status}
          message={selectedMessage.data}
          errorMessage={selectedMessage.errorMessage}
          closeHref={getTimelineHref()}
        />
      )}
    </>
  );
}
