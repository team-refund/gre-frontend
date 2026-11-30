import axios from 'axios';

export async function proxyCommunity(request, path) {
  if (!process.env.API_BASE_URL) return new Response(null, { status: 503 });
  const session = request.cookies.get('JSESSIONID');
  try {
    const response = await axios.request({
      url: new URL(path, process.env.API_BASE_URL).href,
      method: request.method,
      data: ['POST', 'PUT'].includes(request.method) ? await request.json() : undefined,
      headers: session ? { Cookie: `JSESSIONID=${encodeURIComponent(session.value)}` } : {},
      maxRedirects: 0,
      validateStatus: () => true,
    });
    if (response.status === 204) return new Response(null, { status: 204 });
    return Response.json(response.data, {
      status: response.status, headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
