import { ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import EmailDraftEditor from '@/features/cases/components/EmailDraftEditor';

export default async function EmailDraftPage({ searchParams }) {
  const { draftId } = await searchParams;

  if (typeof draftId === 'string' && /^[1-9]\d{0,18}$/.test(draftId)) {
    return (
      <ConceptPage title="이메일 초안 작성·발송"
        action={<ConceptLink href="/cases">← 내 사건</ConceptLink>}>
        <EmailDraftEditor key={draftId} draftId={draftId} />
      </ConceptPage>
    );
  }

  return (
    <ConceptPage title="이메일 초안을 찾을 수 없어요"
      action={<ConceptLink href="/cases">← 내 사건</ConceptLink>} />
  );
}
