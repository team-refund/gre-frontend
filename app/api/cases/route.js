import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request) {
  return relayBackendResponse(await requestBackend(request, '/api/cases'));
}

export async function GET(request) {
  const query = new URLSearchParams();
  query.set('page', request.nextUrl.searchParams.get('page') ?? '0');
  query.set('size', '20');
  return relayBackendResponse(await requestBackend(request, `/api/cases?${query}`));
}
