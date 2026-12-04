'use client';

import { useEffect, useState } from 'react';
import { getCommunityPreview } from '@/features/community/api/posts';
import Link from 'next/link';
import { ConceptBadge, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { BOARDS } from '@/features/community/boards';

export default function CommunityPage() {
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState('최근 게시글을 불러오는 중입니다.');
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await getCommunityPreview();
        if (active) setPreview(data);
      } catch {
        if (active) setMessage('로그인 상태와 연결을 확인해 주세요.');
      }
    }
    load();
    return () => { active = false; };
  }, []);
  const keys = { 'free-posts': 'free', 'question-posts': 'questions', 'dispute-posts': 'disputes' };
  return (
    <ConceptPage community title="서로의 경험이 도움이 되는 공간"
      description="해외직구 환불·교환 고민을 나누고, 해결 과정을 함께 공유해 보세요."
      action={<ConceptLink href="/community/create-post" primary>＋ 글쓰기</ConceptLink>}>
      {!preview && <p role="status">{message}</p>}
      {BOARDS.map(({ slug, title, description, badge }) => (
        <section key={slug} className="mb-7">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div><h2 className="text-2xl font-bold">{title}</h2>
              <p className="mt-1 text-sm text-gre-muted">{description}</p></div>
            <Link className="shrink-0 text-sm text-gre-accent" href={`/community/${slug}`}>
              더보기 →
            </Link>
          </div>
          <div className="grid gap-4 @3xl:grid-cols-3">
            {(preview?.[keys[slug]] ?? []).map((post) => (
              <Link className="min-w-0 rounded-[10px] border border-gre-border bg-white p-6
                hover:border-gre-accent" key={post.postId}
              href={`/community/${slug}/detail?postId=${post.postId}`}>
                <ConceptBadge tone="accent">{badge}</ConceptBadge>
                <h3 className="mt-3 text-sm font-semibold">{post.title}</h3>

                <p className="mt-3 border-t border-gre-border pt-3 text-xs text-gre-muted">작성자: {post.authorId} · {new Date(post.createdAt).toLocaleDateString('ko-KR')}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </ConceptPage>
  );
}
