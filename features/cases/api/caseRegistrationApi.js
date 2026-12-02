import { httpClient } from '@/lib/api/httpClient';

export async function createCase(payload, files = []) {
  let body = payload;
  if (files.length > 0) {
    body = new FormData();
    body.append('case', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    for (const file of files) body.append('files', file);
  }
  const { data } = await httpClient('/api/cases', { method: 'POST', data: body });
  if (!Number.isSafeInteger(data?.caseId) || data.caseId < 1) {
    throw new Error('Invalid case registration response');
  }
  return data.caseId;
}
