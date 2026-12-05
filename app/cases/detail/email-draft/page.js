import { ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import EmailDraftEditor from '@/features/cases/components/EmailDraftEditor';

export default async function EmailDraftPage({ searchParams }) {
  const { draftId, simulateSend } = await searchParams;

  if (typeof draftId === 'string' && /^[1-9]\d{0,18}$/.test(draftId)) {
    const simulateSendFailure = process.env.NODE_ENV === 'development' && simulateSend === 'failed';
    return (
      <EmailDraftEditor key={`${draftId}:${simulateSendFailure}`} draftId={draftId}
        simulateSendFailure={simulateSendFailure} />
    );
  }

  return (
    <ConceptPage title="이메일 초안을 찾을 수 없어요"
      action={<ConceptLink href="/cases">← 내 사건</ConceptLink>} />
  );
}
