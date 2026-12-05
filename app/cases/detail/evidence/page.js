import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCaseEvidence, getCaseEvidences } from '@/features/cases/api/caseApi';
import CaseEvidenceList from '@/features/cases/components/CaseEvidenceList';
import CaseDetailDialog from '@/features/cases/components/CaseDetailDialog';

export default async function CaseEvidencePage({ searchParams }) {
  const { id, evidenceId } = await searchParams;
  const detailHref = typeof id === 'string'
    ? { pathname: '/cases/detail', query: { id } }
    : '/cases/detail';
  const isActualCase = typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);

  if (isActualCase) {
    const { data, errorMessage } = await getCaseEvidences(id);
    const selected = typeof evidenceId === 'string' && /^[1-9]\d{0,18}$/.test(evidenceId)
      ? await getCaseEvidence(id, evidenceId)
      : null;
    return (
      <ConceptPage
        title="증빙 자료"
        description="거래 증빙과 분석 상태를 확인하세요."
        action={<ConceptLink href={detailHref}>← 사건 상세</ConceptLink>}
      >
          <ConceptCard title="증빙 자료">
            {errorMessage ? <p role="alert">{errorMessage}</p> : (
              <CaseEvidenceList evidences={data} caseId={id} />
            )}
          </ConceptCard>
        {selected && (
          <CaseDetailDialog key={evidenceId} title="증빙 상세"
            closeHref={`/cases/detail/evidence?id=${encodeURIComponent(id)}`}>
            {selected.errorMessage ? <p role="alert">{selected.errorMessage}</p> : (
              <>
                <CaseEvidenceList evidences={[selected.data]} caseId={id} isDetail />
                <p className="mt-2 text-sm text-gre-muted">
                  {selected.data.contentType ?? '파일 형식 미확인'}
                  {selected.data.fileSize != null && ` · ${selected.data.fileSize.toLocaleString('ko-KR')} bytes`}
                </p>
              </>
            )}
          </CaseDetailDialog>
        )}
      </ConceptPage>
    );
  }

  return (
    <ConceptPage title="사건을 찾을 수 없어요"
      action={<ConceptLink href="/cases">← 내 사건</ConceptLink>} />
  );
}
