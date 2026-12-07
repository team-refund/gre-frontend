import { ConceptPage } from '@/components/ui/ConceptLayout';
import CurrentUserInfo from '@/features/auth/components/CurrentUserInfo';
import TestLoginForm from '@/features/auth/components/TestLoginForm';
import { isTestLoginEnabled } from '@/features/auth/testLoginConfig';
import GmailConnectionPanel from '@/features/gmail/components/GmailConnectionPanel';

export default async function UserProfilePage({ searchParams }) {
  const { gmail } = await searchParams;

  return (
    <ConceptPage title="마이페이지" description="Gmail 연결과 내 사건을 관리하세요.">
        {isTestLoginEnabled() ? (
          <CurrentUserInfo signedOutContent={<TestLoginForm />}>
            <GmailConnectionPanel outcome={gmail} />
          </CurrentUserInfo>
        ) : <GmailConnectionPanel outcome={gmail} />}
    </ConceptPage>
  );
}
