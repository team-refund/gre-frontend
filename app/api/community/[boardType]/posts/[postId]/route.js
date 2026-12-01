import { proxyCommunity } from '@/lib/api/proxyCommunity';
import axios from 'axios';

export async function GET(request, { params }) {
  const { boardType, postId } = await params;
  if (!process.env.API_BASE_URL) return new Response(null, { status: 503 });
  const session = request.cookies.get('JSESSIONID');
  const url = new URL(
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}`,
    process.env.API_BASE_URL,
  );
  try {
    const response = await axios.get(url.href, {
      headers: session ? { Cookie: `JSESSIONID=${encodeURIComponent(session.value)}` } : {},
      maxRedirects: 0,
      validateStatus: () => true,
    });
    return Response.json(response.data, {
      status: response.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

async function changePost(request, { params }) {
  const { boardType, postId } = await params;
  return proxyCommunity(request,
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}`);
}
export { changePost as PUT, changePost as DELETE };