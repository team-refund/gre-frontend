'use client';

import { useCurrentUser } from '@/contexts/CurrentUserContext';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { httpClient } from '@/lib/api/httpClient';
import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';

export default function CurrentUserInfo({ children, signedOutContent }) {
  const { userId, setUserId } = useCurrentUser();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!userId) {
    return signedOutContent;
  }

  async function handleLogout() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await httpClient('/api/auth/logout', { method: 'POST' });
      setUserId(null);
      router.refresh();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, '로그아웃하지 못했어요.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section aria-labelledby="current-user-heading" className="mt-6">
      <h2 id="current-user-heading" className="text-lg font-semibold">내 정보</h2>
      <p role="status" className="mt-2 text-sm">
        로그인 ID {userId}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isSubmitting}
          className="mt-4 rounded-lg border border-gre-border px-4 py-2 text-sm font-medium
            text-gre-accent hover:bg-gre-selection"
        >
          {isSubmitting ? '로그아웃 중…' : '로그아웃'}
        </button>
        {children}
      </div>
      {errorMessage && <p role="alert" className="mt-3 text-sm text-red-700">{errorMessage}</p>}
    </section>
  );
}
