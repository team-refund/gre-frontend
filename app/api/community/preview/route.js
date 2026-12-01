import { proxyCommunity } from '@/lib/api/proxyCommunity';

export async function GET(request) {
  return proxyCommunity(request, '/api/community/preview');
}
