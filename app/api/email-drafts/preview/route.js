import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 });
  return relayBackendResponse(await requestBackend(request, '/api/email-drafts/preview'));
}
