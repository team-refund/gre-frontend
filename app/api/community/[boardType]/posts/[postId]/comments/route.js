import axios from 'axios';

export async function POST(request, { params }) {
  const { boardType, postId } = await params;
  if (!process.env.API_BASE_URL) return new Response(null, { status: 503 });
  const session = request.cookies.get('JSESSIONID');
  const headers = session ? { Cookie: `JSESSIONID=${encodeURIComponent(session.value)}` } : {};
  try {
    const response = await axios.post(new URL(
      `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/comments`,
      process.env.API_BASE_URL,
    ).href, await request.json(), {
      headers,
      maxRedirects: 0,
      validateStatus: () => true,
    });
    return Response.json(response.data, {
      status: response.status, headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

export async function GET(request, { params }) {
  const { boardType, postId } = await params;
  if (!process.env.API_BASE_URL) return new Response(null, { status: 503 });
  const session = request.cookies.get('JSESSIONID');
  const url = new URL(
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/comments`,
    process.env.API_BASE_URL,
  );
  try {
    url.searchParams.set('pageNo', request.nextUrl.searchParams.get('pageNo') ?? '1');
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
