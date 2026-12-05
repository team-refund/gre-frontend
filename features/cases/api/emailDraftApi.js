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

export async function reopenEmailDraft(draftId) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/reopen`, { method: 'POST' });
  return data;
}

export async function updateEmailDraft(draftId, draft) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}`, {
    method: 'PUT',
    data: draft,
  });
  return data;
}

export async function getEmailReplyThreads(draftId, page, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/reply-threads`, {
    params: { page }, signal,
  });
  return data;
}

export async function sendEmailDraft(draftId, requestKey, replyThreadId, retryAttemptCount) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/send`, {
    method: 'POST',
    data: {
      requestKey,
      ...(replyThreadId ? { replyThreadId } : {}),
      ...(Number.isInteger(retryAttemptCount) ? { retryAttemptCount } : {}),
    },
  });
  return data;
}

export async function getEmailSendAttempts(draftId, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/send-attempts`, { signal });
  return data;
}

export async function translateEmailDraft(draftId, draft, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/translation`, {
    method: 'POST',
    data: draft,
    signal,
  });
  return data;
}

export async function getEmailDraftMessages(draftId, signal) {
  const { data } = await httpClient(`/api/email-drafts/${draftId}/messages`, { signal });
  return data;
}

export async function requestEmailDraftRevision(draftId, revision, { onDelta, signal } = {}) {
  const response = await fetch(`/api/email-drafts/${draftId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify(revision),
    signal,
  });

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw new Error(payload?.message || '초안 수정에 실패했어요.');
  }

  if (!response.body) {
    throw new Error('스트림 응답을 읽을 수 없어요.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const event = JSON.parse(trimmed);
    if (event.type === 'delta' && event.delta) {
      onDelta?.(event.delta);
    } else if (event.type === 'done') {
      result = event.result;
    } else if (event.type === 'error') {
      throw new Error(event.message || '초안 수정에 실패했어요.');
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      handleLine(line);
    }
  }

  buffer += decoder.decode();
  if (buffer.trim()) {
    handleLine(buffer);
  }

  if (!result) {
    throw new Error('초안 수정 결과를 받지 못했어요.');
  }
  return result;
}
