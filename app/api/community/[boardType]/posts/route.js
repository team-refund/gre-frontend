import { proxyCommunity } from '@/lib/api/proxyCommunity';
import axios from 'axios';

export async function GET(request, { params }) {
  const { boardType } = await params;
  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    return new Response(null, { status: 503 });
  }

  const pageNo = request.nextUrl.searchParams.get('pageNo') ?? '1';
  const session = request.cookies.get('JSESSIONID');
  const backendUrl = new URL(
    `/api/community/${encodeURIComponent(boardType)}/posts`,
    apiBaseUrl,
  );
  backendUrl.searchParams.set('pageNo', pageNo);
  backendUrl.searchParams.set('searchType', request.nextUrl.searchParams.get('searchType') ?? 'content');
  backendUrl.searchParams.set('keyword', request.nextUrl.searchParams.get('keyword') ?? '');

  try {
    const response = await axios.get(backendUrl.href, {
      headers: session
        ? { Cookie: `JSESSIONID=${encodeURIComponent(session.value)}` }
        : {},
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

export async function POST(request, { params }) {
  const { boardType } = await params;
  return proxyCommunity(request, `/api/community/${encodeURIComponent(boardType)}/posts`);
}
