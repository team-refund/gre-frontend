'use client';

import { COMMUNITY_CONTENT_WIDTH } from './communityLayout';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ConceptBadge, ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCurrentCommunityUser, listPosts } from './api/posts';
import { useCurrentUser } from '@/contexts/CurrentUserContext';
import { BOARDS } from './boards';

const BOARD_TYPES = {
  'free-posts': 'free',
  'question-posts': 'questions',
  'dispute-posts': 'disputes',
};

export default function BoardPostList({ slug, pageNo }) {
  const board = BOARDS.find((item) => item.slug === slug);
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');
  const { userId: loginId } = useCurrentUser();
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    let isActive = true;
    getCurrentCommunityUser()
      .then((user) => { if (isActive) setCurrentUserId(user.userId); })
      .catch(() => { if (isActive) setCurrentUserId(null); });
    return () => { isActive = false; };
  }, [loginId]);
  const totalPageNo = result?.pager.totalPageNo ?? 0;
  const firstPageNo = Math.floor((pageNo - 1) / 5) * 5 + 1;
  const pageNumbers = Array.from(
    { length: Math.max(0, Math.min(5, totalPageNo - firstPageNo + 1)) },
    (_, index) => firstPageNo + index,
  );

  useEffect(() => {
    let isActive = true;
    async function loadPosts() {
      setIsLoading(true);
      setMessage('');
      try {
        const data = await listPosts(BOARD_TYPES[slug], pageNo);
        if (isActive) setResult(data);
      } catch (error) {
        if (isActive) {
          setMessage(error.status === 401
            ? '로그인 후 게시글을 조회해 주세요.'
            : '게시글을 불러오지 못했습니다.');
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    }
    loadPosts();
    return () => { isActive = false; };
  }, [slug, pageNo]);

  return (
    <ConceptPage community compact contentWidth={COMMUNITY_CONTENT_WIDTH} title={board.title} description={board.description}
      navigation={<Link href="/community"
        className="text-sm text-gre-muted hover:text-gre-accent hover:underline">← 커뮤니티 홈</Link>}
      action={<ConceptLink href={`/community/create-post?board=${slug}`} primary>＋ 글쓰기</ConceptLink>}>
      <nav aria-label="게시판 분류" className="mb-4 flex flex-wrap gap-2">
        {BOARDS.map((item) => (
          <Link key={item.slug} href={`/community/${item.slug}`}
            aria-current={item.slug === slug ? 'page' : undefined}
            className={`inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold
              focus-visible:outline-2 focus-visible:outline-gre-accent ${item.slug === slug
                ? 'bg-gre-accent text-white' : 'border border-gre-border bg-white hover:bg-gre-selection'}`}>
            {item.title}
          </Link>
        ))}
      </nav>
      <ConceptCard title="전체 게시글">
        {isLoading ? <p role="status">게시글을 불러오는 중입니다.</p> : message ? (
          <p role="status">{message}</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-gre-muted">전체 게시글 {result?.pager.totalRows ?? 0}개</p>
            <ul className="divide-y divide-gre-border">
              {result?.data.map((post) => (
                <li key={post.postId}>
                  <Link href={`/community/${slug}/detail?postId=${post.postId}`}
                    aria-label={post.title}
                    className="block rounded-lg px-3 py-4 transition-colors hover:bg-gre-selection focus-visible:outline-2 focus-visible:outline-gre-accent">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="min-w-0 font-semibold">
                      {post.title}
                      {currentUserId !== null && post.authorId === currentUserId && (
                        <span className="ml-2 inline-block rounded bg-gre-selection px-1.5 py-0.5
                          align-middle text-xs font-semibold text-gre-accent">내 글</span>
                      )}
                    </h3>
                    {slug === 'question-posts' && (
                      <ConceptBadge tone={post.questionStatus === 'RESOLVED' ? 'success' : 'approval'}>
                        {post.questionStatus === 'RESOLVED' ? '답변완료' : '질문중'}
                      </ConceptBadge>
                    )}
                  </div>
                  {post.contentPreview && (
                    <p className="mt-1 truncate text-sm text-gre-muted">
                      {Array.from(post.contentPreview).slice(0, 30).join('')}
                      {Array.from(post.contentPreview).length > 30 ? '…' : ''}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-4 text-xs text-gre-muted">
                    <span>작성자: {post.authorId}</span>
                    <span className="shrink-0">조회: {post.viewCount} ·{' '}
                      <time dateTime={post.createdAt}>
                        {new Date(post.createdAt).toLocaleDateString('ko-KR', {
                          timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
                        })}
                      </time>
                    </span>
                  </div>
                  </Link>
                </li>
              ))}
            </ul>
            {result?.data.length === 0 && <p className="py-6">게시글이 없습니다.</p>}
            {result?.pager.totalPageNo > 1 && (
              <nav aria-label="게시글 페이지" className="mt-5 flex justify-center gap-2">
                {[
                  { text: '|<', label: '첫 페이지', target: 1, disabled: pageNo === 1 },
                  { text: '<', label: '이전 페이지', target: pageNo - 1, disabled: pageNo === 1 },
                  ...pageNumbers.map((number) => ({
                    text: String(number), label: `${number}페이지`, target: number,
                    current: number === pageNo,
                  })),
                  { text: '>', label: '다음 페이지', target: pageNo + 1, disabled: pageNo === totalPageNo },
                  { text: '>|', label: '마지막 페이지', target: totalPageNo, disabled: pageNo === totalPageNo },
                ].map(({ text, label, target, disabled, current }) => (
                  disabled ? (
                    <span key={label} aria-label={label} aria-disabled="true"
                      className="gre-button opacity-40">{text}</span>
                  ) : (
                    <Link key={label} href={`/community/${slug}?pageNo=${target}`}
                      aria-label={label} aria-current={current ? 'page' : undefined}
                      className={current ? 'gre-button gre-button-primary' : 'gre-button'}>
                      {text}
                    </Link>
                  )
                ))}
              </nav>
            )}
          </>
        )}
      </ConceptCard>
    </ConceptPage>
  );
}
