import { proxyCommunity } from '@/lib/api/proxyCommunity';

async function changeComment(request, { params }) {
  const { commentId } = await params;
  return proxyCommunity(request, `/api/community/comments/${encodeURIComponent(commentId)}`);
}
export { changeComment as PUT, changeComment as DELETE };
