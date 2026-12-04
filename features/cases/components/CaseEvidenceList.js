import { ConceptBadge, ConceptLink } from '@/components/ui/ConceptLayout';
import Link from 'next/link';
import CaseEvidencePhoto from './CaseEvidencePhoto';

const EVIDENCE_TYPES = {
  IMAGE: '사진',
  ORDER_CONFIRMATION: '주문 확인서',
  PAYMENT_RECORD: '결제 내역',
  REFUND_RECORD: '환불 내역',
  SCREENSHOT: '화면 캡처',
  PHOTO: '사진',
  CONVERSATION: '대화 내역',
  OTHER: '기타',
};

const ANALYSIS_STATUS = {
  PENDING: '대기 중',
  PROCESSING: '분석 중',
  COMPLETED: '분석 완료',
  FAILED: '분석 실패',
};

export default function CaseEvidenceList({ evidences, caseId, isDetail = false }) {
  if (!evidences.length) {
    return <p className="text-sm text-gre-muted">등록된 증빙 자료가 없어요.</p>;
  }

  return (
    <ul className={isDetail ? 'text-sm' : 'grid gap-6 text-sm sm:grid-cols-2'}>
      {evidences.map((evidence) => (
        <li key={evidence.id} className="flex min-w-0 flex-col gap-5 rounded-lg border border-gre-border p-5">
          {caseId && (isDetail ? (
            <CaseEvidencePhoto caseId={caseId} evidence={evidence} isDetail />
          ) : (
            <Link href={{
              pathname: '/cases/detail/evidence',
              query: { id: caseId, evidenceId: String(evidence.id) },
            }} className="block" scroll={false} aria-label={`${evidence.filename || '증빙 사진'} 크게 보기`}>
              <CaseEvidencePhoto caseId={caseId} evidence={evidence} />
            </Link>
          ))}
          <div className="min-w-0">
            <p className="wrap-anywhere font-semibold">{evidence.filename}</p>
            <p className="mt-1 text-gre-muted">
              {Object.hasOwn(EVIDENCE_TYPES, evidence.evidenceType)
                ? EVIDENCE_TYPES[evidence.evidenceType]
                : '유형 확인 필요'}
            </p>
            {isDetail && (
              <div className="mt-4 rounded-lg bg-gray-50 p-3">
                <h3 className="font-semibold">사진 설명</h3>
                <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-gre-muted">
                  {evidence.description || '아직 작성된 사진 설명이 없어요.'}
                </p>
              </div>
            )}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-4 border-t border-gre-border pt-4">
            <ConceptBadge tone={evidence.analysisStatus === 'COMPLETED' ? 'success' : 'neutral'}>
              {Object.hasOwn(ANALYSIS_STATUS, evidence.analysisStatus)
                ? ANALYSIS_STATUS[evidence.analysisStatus]
                : '상태 확인 필요'}
            </ConceptBadge>
            {caseId && !isDetail && (
              <ConceptLink href={{
                pathname: '/cases/detail/evidence',
                query: { id: caseId, evidenceId: String(evidence.id) },
              }} scroll={false}>상세 보기</ConceptLink>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
