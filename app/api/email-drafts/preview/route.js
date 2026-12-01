import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 });
  const response = relayBackendResponse(await requestBackend(request, '/api/email-drafts/preview'));
  if (response.headers.get('content-type')?.includes('application/x-ndjson')) {
    response.headers.set('Cache-Control', 'no-store, no-transform');
    response.headers.set('X-Accel-Buffering', 'no');
  }
  return response;
}
