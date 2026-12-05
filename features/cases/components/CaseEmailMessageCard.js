import CaseDetailDialog from './CaseDetailDialog';
import CaseLifecycleActions from './CaseLifecycleActions';

export default function CaseEmailMessageCard({ caseId, caseStatus, message, errorMessage, closeHref }) {
  return (
    <CaseDetailDialog title="이메일 상세" closeHref={closeHref}>
      {errorMessage ? (
        <p role="alert">{errorMessage}</p>
      ) : (
        <>
          <div className="grid gap-3">
            <label className="gre-label">발신자
              <textarea className="gre-field" rows={1} readOnly value={message.from ?? '—'} />
            </label>
            <label className="gre-label">수신자
              <textarea className="gre-field" rows={1} readOnly value={message.to ?? '—'} />
            </label>
            <label className="gre-label">제목
              <textarea className="gre-field" rows={2} readOnly value={message.subject || '제목 없음'} />
            </label>
            <label className="gre-label">본문
              <textarea className="gre-field" rows={10} readOnly value={message.body || '본문이 없습니다.'} />
            </label>
          </div>
          {caseStatus === 'IN_PROGRESS' && message.direction === 'INBOUND' && (
            <CaseLifecycleActions caseId={caseId} status={caseStatus} messageId={message.messageId} />
          )}
        </>
      )}
    </CaseDetailDialog>
  );
}
