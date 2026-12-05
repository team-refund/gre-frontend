export default function UpdatedTime({ createdAt, updatedAt }) {
  const updated = new Date(updatedAt);
  if (!updatedAt || !(updated.getTime() > new Date(createdAt).getTime())) return null;

  const label = `최근 수정: ${formatCommunityDate(updatedAt)}`;
  return <span className="font-normal text-gre-muted">
    {' · '}
    <time dateTime={updatedAt} title={label} aria-label={label} tabIndex={0}
      className="cursor-help rounded-sm underline decoration-dotted underline-offset-2 focus-visible:outline-2 focus-visible:outline-gre-accent">
      수정됨
    </time>
  </span>;
}
export function formatCommunityDate(value) {
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(value));
  const date = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${date.year}.${date.month}.${date.day} ${date.hour}:${date.minute}`;
}

