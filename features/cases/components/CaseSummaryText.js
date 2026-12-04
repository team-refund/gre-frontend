import Link from 'next/link';

const SOURCE_LINKS = {
  EMAIL: { pathname: '/cases/detail/timeline', param: 'messageId', label: '이메일 보기' },
};

export default function CaseSummaryText({ caseId, summary, sources = [] }) {
  return (
    <p className="wrap-anywhere whitespace-pre-wrap">
      {summary}
      {sources.map(({ sourceType, sourceId }) => {
        const link = SOURCE_LINKS[sourceType];
        if (!link || !/^[1-9]\d{0,18}$/.test(sourceId)) return null;
        return (
          <Link
            key={`${sourceType}-${sourceId}`}
            href={{ pathname: link.pathname, query: { id: caseId, [link.param]: sourceId } }}
            className="ml-2 inline-block font-medium underline underline-offset-2"
          >
            {link.label}
          </Link>
        );
      })}
    </p>
  );
}
