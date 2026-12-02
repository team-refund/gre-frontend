import { proxyError } from '@/lib/api/sessionProxy';

export async function GET(request, { params }) {
  const { runId } = await params;
  if (!/^[1-9]\d{0,18}$/.test(runId)) return proxyError(404, '실행 기록을 찾을 수 없어요.');
  const session = request.cookies.get('JSESSIONID')?.value;
  if (!session) return proxyError(401, '다시 로그인해 주세요.');
  if (!process.env.API_BASE_URL) return proxyError(503, '실행 상태에 연결할 수 없어요.');

  try {
    const upstream = await fetch(
      new URL(`/api/orchestrator-runs/${runId}/events`, process.env.API_BASE_URL),
      {
        headers: { Cookie: `JSESSIONID=${encodeURIComponent(session)}`, Accept: 'text/event-stream' },
        signal: request.signal,
        cache: 'no-store',
        redirect: 'manual',
      },
    );
    if (!upstream.ok || !upstream.headers.get('content-type')?.startsWith('text/event-stream')) {
      await upstream.body?.cancel();
      return proxyError(upstream.status >= 400 ? upstream.status : 502, '실행 상태에 연결할 수 없어요.');
    }
    return new Response(upstream.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return proxyError(502, '실행 상태 연결이 끊어졌어요.');
  }
}
