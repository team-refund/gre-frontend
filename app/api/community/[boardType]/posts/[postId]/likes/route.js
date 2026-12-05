import { relayBackendResponse, requestBackend } from '@/lib/api/sessionProxy';

async function handleLikes(request, { params }) {
  const { boardType, postId } = await params;
  return relayBackendResponse(await requestBackend(request,
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/likes`));
}

export { handleLikes as GET, handleLikes as POST, handleLikes as DELETE };
