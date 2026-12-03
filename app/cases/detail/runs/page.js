import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCaseRun, getCaseRuns } from '@/features/cases/api/caseApi';
import CaseRunSteps from '@/features/cases/components/CaseRunSteps';
import CaseRunEvents from '@/features/cases/components/CaseRunEvents';
import CaseSummaryText from '@/features/cases/components/CaseSummaryText';

const ID = /^[1-9]\d{0,18}$/;
const LABELS = {
  PENDING: '대기 중', PROCESSING: '처리 중', COMPLETED: '완료', FAILED: '실패', CANCELLED: '취소됨',
};

export default async function CaseRunsPage({ searchParams }) {
  const { id, page: pageParam, runId } = await searchParams;
  if (typeof id !== 'string' || !ID.test(id)) {
    return <ConceptPage title="사건을 찾을 수 없어요" action={<ConceptLink href="/cases">내 사건</ConceptLink>} />;
  }
  const requestedPage = Number(pageParam ?? 0);
  const page = Number.isInteger(requestedPage) && requestedPage >= 0 && requestedPage <= 2_147_483_647
    ? requestedPage : 0;
  const [result, selected] = await Promise.all([
    getCaseRuns(id, page),
    typeof runId === 'string' && ID.test(runId) ? getCaseRun(id, runId) : null,
  ]);
  const href = (targetPage, targetRun) => ({
    pathname: '/cases/detail/runs',
    query: { id, page: targetPage, ...(targetRun ? { runId: targetRun } : {}) },
  });
  return (
    <ConceptPage title="지휘자 실행 목록"
      action={<ConceptLink href={{ pathname: '/cases/detail', query: { id } }}>← 사건 상세</ConceptLink>}>
      <ConceptCard title="실행 기록">
        {result.errorMessage && <p role="alert">{result.errorMessage}</p>}
        {result.data?.items.length === 0 && <p>이 페이지에 실행 기록이 없어요.</p>}
        <ul className="divide-y divide-gre-border">
          {result.data?.items.map((run) => (
            <li key={run.id} className="flex items-center justify-between gap-3 py-3">
              <span>Run #{run.id} · {LABELS[run.status] ?? run.status}</span>
              <ConceptLink href={href(page, run.id)}>실행 보기</ConceptLink>
            </li>
          ))}
        </ul>
        {result.data && (
          <nav className="mt-4 flex gap-3" aria-label="실행 목록 페이지">
            {page > 0 && <ConceptLink href={href(page - 1)}>이전</ConceptLink>}
            {(page + 1) * result.data.size < result.data.total && (
              <ConceptLink href={href(page + 1)}>다음</ConceptLink>
            )}
          </nav>
        )}
      </ConceptCard>
      {selected && (
        <ConceptCard title={`Run #${runId}`} className="mt-6">
          {selected.errorMessage && <p role="alert">{selected.errorMessage}</p>}
          {selected.data?.status === 'COMPLETED' ? (
            <>
              <CaseSummaryText
                caseId={id}
                summary={selected.data.caseSummary || '저장된 사건 요약이 없어요.'}
                sources={selected.data.caseSummarySources}
              />
              {selected.data.steps?.length > 0 && (
                <div className="mt-4 border-t border-gre-border pt-4">
                  <h3 className="gre-subsection-title mb-3">지휘자 판단 근거 및 검토 기록</h3>
                  <CaseRunSteps steps={selected.data.steps} />
                </div>
              )}
            </>
          ) : selected.data && (
            <>
              <p>{LABELS[selected.data.status] ?? selected.data.status}</p>
              {['PENDING', 'PROCESSING'].includes(selected.data.status)
                ? <CaseRunEvents key={selected.data.id} runId={selected.data.id}
                    initialStatus={selected.data.status} initialSteps={selected.data.steps} />
                : <CaseRunSteps steps={selected.data.steps ?? []} />}
            </>
          )}
        </ConceptCard>
      )}
    </ConceptPage>
  );
}
