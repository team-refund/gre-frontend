import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

export async function GET(request, { params }) {
  const { boardType, postId } = await params;
  return relayBackendResponse(await requestBackend(request,
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/related`));
}
