import { httpClient } from '@/lib/api/httpClient';

export async function uploadCaseEvidence(caseId, file) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await httpClient(`/api/cases/${encodeURIComponent(caseId)}/evidences`, {
    method: 'POST', data: form,
  });
  return data;
}
