import { cookies } from 'next/headers';

import { getApiErrorMessage } from '@/lib/api/getApiErrorMessage';
import { httpClient } from '@/lib/api/httpClient';
import { HttpError } from '@/lib/api/httpError';

const CASE_LOAD_FAILED = '사건을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

export async function getCaseHistories(caseId) {
  const items = [];
  let page = 0;
  while (true) {
    const result = await getCaseResource(
      `/api/cases/${encodeURIComponent(caseId)}/histories`, { page, size: 100 },
      '사건 이력을 불러오지 못했어요.',
    );
    if (result.errorMessage) return result;
    if (!Array.isArray(result.data?.items) || !Number.isInteger(result.data.total)) {
      return { errorMessage: '사건 이력 응답을 확인할 수 없어요.' };
    }
    items.push(...result.data.items);
    if (items.length >= result.data.total || result.data.items.length === 0) break;
    page += 1;
  }
  return { data: { items } };
}

export async function getCasePolicyReview(caseId, runId) {
  if (!runId) return { data: { items: [] } };
  const result = await getCaseResource(
    `/api/cases/${encodeURIComponent(caseId)}/policy-evidences`, { runId },
    '정책 근거를 불러오지 못했어요.',
  );
  if (result.errorMessage) return result;
  if (Array.isArray(result.data?.items) && String(result.data.runId) === String(runId)) return result;
  return { errorMessage: '정책 근거 응답을 확인할 수 없어요.' };
}
const EVIDENCE_LOAD_FAILED = '증빙 자료를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

const EMAIL_MESSAGES_LOAD_FAILED = '이메일 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';
const EMAIL_MESSAGE_LOAD_FAILED = '이메일을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.';

function caseLoadError(status, error, fallback, notFoundMessage) {
  if (status === 401) return '마이페이지에서 로그인한 뒤 다시 확인해 주세요.';
  if (status === 403) return '사건을 조회할 권한이 없어요.';
  if (status === 404) return notFoundMessage ?? '사건을 찾을 수 없어요.';
  return getApiErrorMessage(error, fallback);
}

async function getCaseResource(path, params, fallback = CASE_LOAD_FAILED, notFoundMessage) {
  const session = (await cookies()).get('JSESSIONID')?.value;
  if (!session) return { status: 401, errorMessage: caseLoadError(401) };
  if (!process.env.API_BASE_URL) return { errorMessage: fallback };

  try {
    const { status, data } = await httpClient(new URL(path, process.env.API_BASE_URL).href, {
      method: 'GET',
      params,
      headers: { Cookie: `JSESSIONID=${encodeURIComponent(session)}` },
      maxRedirects: 0,
      timeout: 10000,
    });
    return status === 200 ? { data } : { errorMessage: fallback };
  } catch (error) {
    const status = error instanceof HttpError ? error.status : undefined;
    return { status, errorMessage: caseLoadError(status, error, fallback, notFoundMessage) };
  }
}

export async function getCaseTotals() {
  if (!process.env.API_BASE_URL) return null;

  try {
    const { data } = await httpClient(new URL('/api/cases/statistics', process.env.API_BASE_URL).href, {
      method: 'GET',
      maxRedirects: 0,
      timeout: 10000,
    });
    if (Number.isSafeInteger(data?.totalCount) && Number.isSafeInteger(data?.finishedCount)
      && data.finishedCount >= 0 && data.finishedCount <= data.totalCount) {
      return data;
    }
  } catch {
    // Keep the public cards visible when totals cannot be loaded.
  }
  return null;
}

export async function getCases(page, status) {
  const result = await getCaseResource('/api/cases', { page, size: 20, status });
  if (result.errorMessage) return result;

  const { data } = result;
  if (!Array.isArray(data?.cases) || !Number.isInteger(data.size) || data.size < 1
    || !Number.isInteger(data.totalElements) || data.totalElements < 0) {
    return { errorMessage: CASE_LOAD_FAILED };
  }
  return result;
}

export async function getCase(id) {
  const result = await getCaseResource(`/api/cases/${encodeURIComponent(id)}`);
  if (result.errorMessage) return result;
  return typeof result.data?.title === 'string' ? result : { errorMessage: CASE_LOAD_FAILED };
}

export async function getCaseEvidences(id) {
  const path = `/api/cases/${encodeURIComponent(id)}/evidences`;
  const result = await getCaseResource(path, undefined, EVIDENCE_LOAD_FAILED);
  if (result.errorMessage || Array.isArray(result.data)) return result;
  return { errorMessage: EVIDENCE_LOAD_FAILED };
}

export async function getCaseInteractions(caseId) {
  const fallback = '추가 질문을 불러오지 못했어요.';
  const items = [];
  let page = 0;
  while (true) {
    const result = await getCaseResource(
      `/api/cases/${encodeURIComponent(caseId)}/interactions`,
      { status: 'PENDING', page, size: 100 }, fallback,
    );
    if (result.errorMessage) return result;
    if (!Array.isArray(result.data?.items) || !Number.isInteger(result.data.total)) {
      return { errorMessage: fallback };
    }
    items.push(...result.data.items);
    if (items.length >= result.data.total || result.data.items.length === 0) break;
    page += 1;
  }
  return { data: { items } };
}

export async function getCaseEvidence(caseId, evidenceId) {
  const path = `/api/cases/${encodeURIComponent(caseId)}/evidences/${encodeURIComponent(evidenceId)}`;
  const result = await getCaseResource(path, undefined, EVIDENCE_LOAD_FAILED, '증빙 자료를 찾을 수 없어요.');
  if (result.errorMessage) return result;
  if (String(result.data?.id) !== evidenceId || String(result.data?.caseId) !== caseId) {
    return { errorMessage: EVIDENCE_LOAD_FAILED };
  }
  return result;
}

export async function getCaseRun(caseId, runId) {
  const fallback = '지휘자 실행 상태를 불러오지 못했어요.';
  const result = await getCaseResource(
    `/api/orchestrator-runs/${encodeURIComponent(runId)}`, undefined, fallback, '실행 기록을 찾을 수 없어요.',
  );
  if (result.errorMessage) return result;
  if (String(result.data?.id) !== String(runId) || String(result.data?.caseId) !== caseId) {
    return { errorMessage: fallback };
  }
  return result;
}

export async function getCaseRuns(caseId, page) {
  const fallback = '지휘자 실행 목록을 불러오지 못했어요.';
  const result = await getCaseResource(
    `/api/cases/${encodeURIComponent(caseId)}/runs`, { page, size: 20 }, fallback,
  );
  if (result.errorMessage) return result;
  return Array.isArray(result.data?.items) && Number.isSafeInteger(result.data.total)
    ? result : { errorMessage: fallback };
}

export async function getCaseEmailMessages(caseId, page = 0) {
  const path = `/api/cases/${encodeURIComponent(caseId)}/email-messages`;
  const result = await getCaseResource(path, { page, size: 20 }, EMAIL_MESSAGES_LOAD_FAILED);
  if (result.errorMessage) return result;
  const { data } = result;
  if (!Array.isArray(data?.items) || !Number.isInteger(data.size) || data.size < 1
    || !Number.isInteger(data.total) || data.total < 0) {
    return { errorMessage: EMAIL_MESSAGES_LOAD_FAILED };
  }
  return result;
}

export async function getCaseEmailMessage(caseId, messageId) {
  const path = `/api/cases/${encodeURIComponent(caseId)}/email-messages/${encodeURIComponent(messageId)}`;
  const result = await getCaseResource(
    path, undefined, EMAIL_MESSAGE_LOAD_FAILED, '이메일을 찾을 수 없어요.',
  );
  if (result.errorMessage || String(result.data?.messageId) === messageId) return result;
  return { errorMessage: EMAIL_MESSAGE_LOAD_FAILED };
}
