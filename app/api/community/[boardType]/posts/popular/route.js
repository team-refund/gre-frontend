import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function GET(request, { params }) {
  const { boardType } = await params;
  const sort = request.nextUrl.searchParams.get('sort') ?? 'likes';
  return relayBackendResponse(await requestBackend(request,
    `/api/community/${encodeURIComponent(boardType)}/posts/popular?sort=${encodeURIComponent(sort)}`));
}
