'use client';

import { useEffect, useState } from 'react';
import { getCommunityPreview } from '@/features/community/api/posts';
import Link from 'next/link';
import { ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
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
      {BOARDS.map(({ slug, title, description }) => (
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
              <CommunityPostCard
                key={post.postId}
                post={post}
                slug={slug}
              />
            ))}
          </div>
        </section>
      ))}
    </ConceptPage>
  );
}

function CommunityPostCard({ post, slug }) {
  const { postId, title, contentPreview, authorId, createdAt, likeCount } = post;

  return (
    <Link
      className="flex min-w-0 flex-col rounded-[10px] border border-gre-border bg-white
        px-6 pt-5 transition-colors hover:border-gre-accent hover:bg-neutral-50
        focus-visible:outline-2 focus-visible:outline-gre-accent"
      href={`/community/${slug}/detail?postId=${postId}`}
    >
      <div className="flex-1 pb-3">
        <h3 className="wrap-anywhere text-sm font-semibold">{title}</h3>
        {contentPreview && (
          <p className="mt-2 line-clamp-2 wrap-anywhere text-xs leading-5 text-gre-muted">
            {contentPreview}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2
        border-t border-gre-border py-3 text-xs text-gre-muted">
        <p>작성자: {authorId} · {new Date(createdAt).toLocaleDateString('ko-KR')}</p>
        <span className="inline-flex items-center gap-1">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 text-red-600"
            fill="currentColor">
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
          </svg>
          <span className="sr-only">좋아요 </span>
          {likeCount ?? 0}
        </span>
      </div>
    </Link>
  );
}
