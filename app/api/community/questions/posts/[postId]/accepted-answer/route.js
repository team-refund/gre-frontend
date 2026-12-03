import { proxyCommunity } from '@/lib/api/proxyCommunity';

export async function GET(request, { params }) {
  const { postId } = await params;
  return proxyCommunity(request,
    `/api/community/questions/posts/${encodeURIComponent(postId)}/accepted-answer`);
}
