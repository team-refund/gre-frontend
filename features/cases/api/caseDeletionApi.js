import { httpClient } from '@/lib/api/httpClient';

export async function deleteCase(caseId) {
  await httpClient(`/api/cases/${encodeURIComponent(caseId)}`, { method: 'DELETE' });
}
