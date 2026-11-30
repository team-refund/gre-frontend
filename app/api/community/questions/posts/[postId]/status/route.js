import { proxyCommunity } from '@/lib/api/proxyCommunity';

export async function PUT(request, { params }) {
  const { postId } = await params;
  return proxyCommunity(request,
    `/api/community/questions/posts/${encodeURIComponent(postId)}/status`);
}