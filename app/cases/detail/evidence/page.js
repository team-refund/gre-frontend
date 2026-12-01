import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCase, getCaseEvidence, getCaseEvidences, getCasePolicyReview } from '@/features/cases/api/caseApi';
import CasePolicyReview from '@/features/cases/components/CasePolicyReview';
import CaseEvidenceList from '@/features/cases/components/CaseEvidenceList';

export default async function CaseEvidencePage({ searchParams }) {
  const { id, evidenceId } = await searchParams;
  const detailHref = typeof id === 'string'
    ? { pathname: '/cases/detail', query: { id } }
    : '/cases/detail';
  const isActualCase = typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);

  if (isActualCase) {
    const { data, errorMessage } = await getCaseEvidences(id);
    const caseResult = await getCase(id);
    const policyReview = caseResult.errorMessage
      ? { errorMessage: caseResult.errorMessage }
      : await getCasePolicyReview(id, caseResult.data.latestRun?.id);
    const selected = typeof evidenceId === 'string' && /^[1-9]\d{0,18}$/.test(evidenceId)
      ? await getCaseEvidence(id, evidenceId)
      : null;
    return (
      <ConceptPage
        title="증빙 및 정책 근거"
        description="거래 증빙과 분석 상태를 확인하세요."
        action={<ConceptLink href={detailHref}>← 사건 상세</ConceptLink>}
      >
        <div className="grid gap-6 @3xl:grid-cols-2">
          <ConceptCard title="증빙 자료">
            {errorMessage ? <p role="alert">{errorMessage}</p> : (
              <CaseEvidenceList evidences={data} caseId={id} />
            )}
          </ConceptCard>
          <ConceptCard title="정책 근거">
            <CasePolicyReview result={policyReview} />
          </ConceptCard>
        </div>
        {selected && (
          <ConceptCard title="증빙 상세" className="mt-6">
            {selected.errorMessage ? <p role="alert">{selected.errorMessage}</p> : (
              <>
                <CaseEvidenceList evidences={[selected.data]} />
                <p className="mt-2 text-sm text-gre-muted">
                  {selected.data.contentType ?? '파일 형식 미확인'}
                  {selected.data.fileSize != null && ` · ${selected.data.fileSize.toLocaleString('ko-KR')} bytes`}
                </p>
              </>
            )}
            <div className="mt-3">
              <ConceptLink href={{ pathname: '/cases/detail/evidence', query: { id } }}>
                상세 닫기
              </ConceptLink>
            </div>
          </ConceptCard>
        )}
      </ConceptPage>
    );
  }

  return (
    <ConceptPage title="사건을 찾을 수 없어요"
      action={<ConceptLink href="/cases">← 내 사건</ConceptLink>} />
  );
}
