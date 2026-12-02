import { redirect } from 'next/navigation';

export default async function GmailConnectionPage({ searchParams }) {
  const { gmail } = await searchParams;
  const query = new URLSearchParams();
  if (typeof gmail === 'string') query.set('gmail', gmail);
  redirect(query.size ? `/me?${query}` : '/me');
}
