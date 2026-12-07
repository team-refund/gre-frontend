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
const COMPLETED_STATUSES = ['REGISTERED', 'RESOLVED', 'CLOSED'];
const TIMELINE_TONES = {
  REGISTERED: 'bg-gre-border/25 text-gre-muted',
  ANALYZING: 'bg-yellow-50 text-yellow-800',
  NEED_USER_INFO: 'bg-red-50 text-red-800',
  WAITING_APPROVAL: 'bg-emerald-50 text-emerald-800',
  WAITING_SEND: 'bg-emerald-50 text-emerald-800',
  IN_PROGRESS: 'bg-violet-50 text-violet-800',
  WAITING_REFUND: 'bg-emerald-50 text-emerald-800',
  RESOLVED: 'bg-blue-50 text-blue-800',
  CLOSED: 'bg-blue-50 text-blue-800',
  OUTBOUND: 'bg-cyan-50 text-cyan-800',
  INBOUND: 'bg-teal-50 text-teal-800',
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
      {categories.length > 1 && (
        <label className="gre-label mb-4 flex flex-wrap items-center justify-end gap-x-3">
          <span>현재 페이지 기록 유형</span>
          <select className="gre-field w-auto max-w-full" value={selectedCategory}
            onChange={(event) => setCategory(event.target.value)}>
            <option value="all">전체</option>
            {categories.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      )}
      <ConceptCard className="px-4 py-10">
        {histories?.errorMessage && <p role="alert">{histories.errorMessage}</p>}
        {messages.errorMessage && <p role="alert">{messages.errorMessage}</p>}
        {entries.length === 0 ? (
          <p className="text-sm text-gre-muted">이 페이지에 표시할 기록이 없어요.</p>
        ) : (
          <ol className="relative mx-1 space-y-6 pl-[22px] text-sm/5 sm:mx-4 sm:pl-[34px] lg:mx-6">
            {visibleEntries.map(({ status, label, date, message, historyId, description }) => {
              const tone = TIMELINE_TONES[message?.direction ?? status]
                ?? 'bg-gre-border/25 text-gre-muted';
              const isComplete = Boolean(message) || COMPLETED_STATUSES.includes(status);
              return (
                <li
                  key={message ? `email-${message.messageId}` : historyId ?? label}
                  className="relative grid gap-2 [--timeline-axis:-21px]
                    sm:[--timeline-axis:-33px] md:grid-cols-[9rem_minmax(0,1fr)] md:gap-3
                    before:absolute before:top-3 before:left-(--timeline-axis)
                    before:-translate-x-1/2
                    before:h-[calc(100%+1.5rem)] before:w-0.5 before:bg-gre-border
                    last:before:hidden"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-3 left-(--timeline-axis) size-3
                      -translate-x-1/2 -translate-y-1/2 rounded-full
                      bg-gre-accent ring-4 ring-white"
                  />
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:flex-col md:items-start">
                    <p className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${tone}`}>
                      <svg
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {isComplete ? (
                          <path d="m3.5 8 3 3 6-6" />
                        ) : (
                          <>
                            <circle cx="8" cy="8" r="6" />
                            <path d="M8 4.5V8l2 1.5" />
                          </>
                        )}
                      </svg>
                      <span className="sr-only">{isComplete ? '완료: ' : '진행·대기: '}</span>
                      {message ? getEmailDirectionLabel(message.direction) : label}
                    </p>
                    <time className="text-gre-muted" dateTime={date ?? undefined}>
                      {formatTimelineDate(date)}
                    </time>
                  </div>
                  {(message || description) && (
                    <div className="min-w-0 space-y-3 rounded-lg border border-gre-border bg-white
                      px-3 py-2.5 sm:px-4">
                      {message && (
                        <div className="flex items-center gap-4">
                          <p className="flex min-w-0 flex-1 items-start gap-2 font-semibold">
                            <svg
                              aria-hidden="true"
                              className="mt-0.5 size-3.5 shrink-0 text-gre-muted"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <rect x="1.75" y="3.5" width="12.5" height="9" rx="1.5" />
                              <path d="m2.25 5 5.75 4 5.75-4" />
                            </svg>
                            <span className="min-w-0 wrap-anywhere">{message.subject || '제목 없음'}</span>
                          </p>
                          <ConceptLink href={getTimelineHref({ messageId: message.messageId })} scroll={false}>
                            이메일 보기
                          </ConceptLink>
                        </div>
                      )}
                      {description && (
                        <p className="wrap-anywhere whitespace-pre-wrap">{description}</p>
                      )}
                    </div>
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
