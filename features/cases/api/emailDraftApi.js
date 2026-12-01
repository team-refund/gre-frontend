import { httpClient } from '@/lib/api/httpClient';

export async function getEmailDraft(draftId, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}`, { signal });
  return data;
}

export async function approveEmailDraft(draftId, draft) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/approve`, {
    method: 'POST',
    data: draft,
  });
  return data;
}

export async function updateEmailDraft(draftId, draft) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}`, {
    method: 'PUT',
    data: draft,
  });
  return data;
}

export async function sendEmailDraft(draftId, requestKey) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/send`, {
    method: 'POST',
    data: { requestKey },
  });
  return data;
}

export async function getEmailSendAttempts(draftId, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/send-attempts`, { signal });
  return data;
}

export async function requestEmailDraftRevision(draftId, message, revision) {
  const response = await fetch(`/api/email-drafts/${draftId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify({ message, revision }),
  });
  if (!response.ok) {
    if (response.status === 501) throw new Error('AI 수정은 API 연결 후 사용할 수 있어요.');
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || '초안 수정 요청을 처리하지 못했어요.');
  }

  const events = (await response.text()).split('\n');
  for (const line of events) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (event.type === 'error') throw new Error(event.message || '초안 수정에 실패했어요.');
    if (event.type === 'completed') return;
  }
  throw new Error('초안 수정 완료를 확인하지 못했어요.');
}
