import { proxyError, relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function GET(request, { params }) {
  const { caseId, evidenceId } = await params;
  if (!/^[1-9]\d{0,18}$/.test(caseId) || !/^[1-9]\d{0,18}$/.test(evidenceId)) {
    return proxyError(404, '증빙 자료를 찾을 수 없어요.');
  }

  // 로그인 세션을 전달하고 사진 응답을 텍스트 변환 없이 그대로 전송합니다.
  const upstream = await requestBackend(
    request, `/api/cases/${caseId}/evidences/${evidenceId}/file`,
  );
  const response = relayBackendResponse(upstream);
  for (const name of ['content-disposition', 'content-length']) {
    const value = upstream.headers.get(name);
    if (value) response.headers.set(name, value);
  }
  return response;
}
