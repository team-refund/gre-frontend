import { NextResponse } from 'next/server';
import { proxyError, requestBackend } from '@/lib/api/sessionProxy';

export async function POST(request) {
  const upstream = await requestBackend(request, '/logout');
  if (!upstream.ok && ![302, 401].includes(upstream.status)) {
    return proxyError(502, '로그아웃하지 못했어요. 다시 시도해 주세요.');
  }
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set('JSESSIONID', '', { path: '/', maxAge: 0, httpOnly: true, sameSite: 'lax' });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
