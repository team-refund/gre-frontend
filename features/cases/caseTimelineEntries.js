import { getCaseStatusLabel } from './caseDisplay';

const DATE_FORMATTER = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

export function timelineTimestamp(date) {
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) ? timestamp : -Infinity;
}

export function formatTimelineDate(date) {
  const timestamp = timelineTimestamp(date);
  return Number.isFinite(timestamp) ? DATE_FORMATTER.format(timestamp) : '—';
}

export function getCaseMilestones({ createdAt, resolvedAt }) {
  return [
    { status: 'RESOLVED', label: '환불 완료 확인', date: resolvedAt },
    { status: 'REGISTERED', label: '사건 등록', date: createdAt },
  ].filter(({ date }) => Number.isFinite(timelineTimestamp(date)));
}

export function getTimelineHistoryLabel({ status, description }) {
  if (status === 'REGISTERED') return '사건 등록';
  if (status === 'RESOLVED') return '환불 완료 확인';
  if (status === 'CLOSED') return '사건 종료';
  if (['IN_PROGRESS', 'WAITING_REFUND'].includes(status)
    && description === '사용자가 아직 환불받지 못했다고 확인했습니다.') {
    return '미환불 확인';
  }
  if (status === 'NEED_USER_INFO') return '추가 정보 요청';
  if (status === 'WAITING_APPROVAL') return '이메일 승인 대기';
  if (status === 'WAITING_REFUND') return '환불 확인 대기';
  if (status === 'IN_PROGRESS') return '사건 진행 중';
  return getCaseStatusLabel(status);
}

export function buildTimelineEntries(caseDetail, messages, previousMessages, page, histories) {
  const items = messages?.items ?? [];
  const hasNext = messages && (page + 1) * messages.size < messages.total;
  const lowerBound = hasNext ? timelineTimestamp(items.at(-1)?.sentOrReceivedAt) : -Infinity;
  const upperBound = page === 0
    ? Infinity
    : timelineTimestamp(previousMessages?.items.at(-1)?.sentOrReceivedAt);

  const records = (histories ?? []).map((item) => {
    const label = getTimelineHistoryLabel(item);
    const showsDescription = ['NEED_USER_INFO', 'WAITING_APPROVAL', 'WAITING_REFUND', 'IN_PROGRESS']
      .includes(item.status) && label !== '미환불 확인';
    return {
      status: item.status,
      label,
      date: item.createdAt,
      historyId: item.id,
      description: showsDescription ? item.description : null,
    };
  });
  for (const milestone of getCaseMilestones(caseDetail)) {
    if (!records.some((record) => record.status === milestone.status)) records.push(milestone);
  }
  const milestones = records.filter(({ date }) => {
    const timestamp = timelineTimestamp(date);
    return timestamp >= lowerBound && timestamp < upperBound;
  });
  const emails = items.map((message) => ({ date: message.sentOrReceivedAt, message }));
  return [...emails, ...milestones].sort((left, right) => {
    const a = timelineTimestamp(left.date);
    const b = timelineTimestamp(right.date);
    if (a === b) return 0;
    return a > b ? -1 : 1;
  });
}
