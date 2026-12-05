'use client';

import { COMMUNITY_CONTENT_WIDTH, COMMUNITY_DETAIL_GRID } from './communityLayout';
import PopularPostsPanel from './PopularPostsPanel';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ConceptBadge, ConceptCard, ConceptPage } from '@/components/ui/ConceptLayout';
import { getCurrentCommunityUser, listPosts } from './api/posts';
import { useCurrentUser } from '@/contexts/CurrentUserContext';
import { BOARDS } from './boards';

const BOARD_TYPES = {
  'free-posts': 'free',
  'question-posts': 'questions',
  'dispute-posts': 'disputes',
};

export default function BoardPostList({ slug, pageNo, searchType, keyword }) {
  const router = useRouter();
  const searchRef = useRef(null);

  function handleSearch() {
    const query = new URLSearchParams({
      searchType: searchRef.current.querySelector('select').value,
      keyword: searchRef.current.querySelector('input').value,
    });
    router.push(`/community/${slug}?${query}`);
  }

  const board = BOARDS.find((item) => item.slug === slug);
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');
  const { userId: loginId } = useCurrentUser();
  const [currentUserId, setCurrentUserId] = useState(null);
  function searchQuery(targetPage) {
    return new URLSearchParams({ pageNo: String(targetPage), searchType, keyword }).toString();
  }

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
        const data = await listPosts(BOARD_TYPES[slug], pageNo, searchType, keyword);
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
  }, [slug, pageNo, searchType, keyword]);

  return (
    <ConceptPage community compact contentWidth={COMMUNITY_CONTENT_WIDTH} title={board.title} description={board.description}
      navigation={<Link href="/community"
        className="text-sm text-gre-muted hover:text-gre-accent hover:underline">← 커뮤니티 홈</Link>}>
      <div className={COMMUNITY_DETAIL_GRID}>
      <ConceptCard>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gre-border pb-3">
      <nav aria-label="게시판 분류" className="flex flex-wrap gap-2">
        {BOARDS.map((item) => (
          <Link key={item.slug} href={`/community/${item.slug}`}
            aria-current={item.slug === slug ? 'page' : undefined}
            className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold
              focus-visible:outline-2 focus-visible:outline-gre-accent ${item.slug === slug
                ? 'bg-gre-selection text-gre-accent' : 'text-gre-muted hover:bg-gre-selection hover:text-gre-text'}`}>
            {item.title}
          </Link>
        ))}
      </nav>
      <div key={`${slug}-${searchType}-${keyword}`} ref={searchRef}
        className="flex flex-wrap items-center gap-2" role="search" aria-label="게시글 검색">
        <select name="searchType" defaultValue={searchType} aria-label="검색 기준"
          className="h-8 rounded-lg border border-gre-border bg-white px-2 text-xs focus-visible:outline-gre-accent">
          <option value="author">작성자</option>
          <option value="content">제목+내용</option>
          <option value="comment">댓글</option>
        </select>
        <input name="keyword" type="search" defaultValue={keyword}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            handleSearch();
          }} aria-label="검색어"
          placeholder="작성자는 사용자 ID로 검색" maxLength={200}
          className="h-8 w-44 rounded-lg border border-gre-border px-3 text-xs placeholder:text-gre-muted focus-visible:outline-gre-accent" />
        <button type="button" onClick={handleSearch} className="h-8 rounded-lg bg-gre-selection px-3 text-xs font-semibold text-gre-accent hover:bg-gre-accent/15">검색</button>
        {keyword && <Link href={`/community/${slug}`} className="text-xs text-gre-muted hover:underline">초기화</Link>}
      </div>
      </div>
      <h2 className="gre-section-title mb-3">
        {isLoading || message ? '게시글' : `${keyword ? '검색 결과' : '게시글'} ${result?.pager.totalRows ?? 0}개`}
      </h2>
        {isLoading ? <p role="status">게시글을 불러오는 중입니다.</p> : message ? (
          <p role="status">{message}</p>
        ) : (
          <>
            <ul className="community-content-reveal divide-y divide-gre-border">
              {result?.data.map((post) => (
                <li key={post.postId}>
                  <Link href={`/community/${slug}/detail?postId=${post.postId}&${searchQuery(pageNo)}`}
                    aria-label={post.title}
                    className="block rounded-lg px-3 py-3 transition-colors hover:bg-gre-selection focus-visible:outline-2 focus-visible:outline-gre-accent">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="min-w-0 text-sm font-semibold">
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
                    <p className="mt-1 truncate text-xs leading-5 text-gre-muted">
                      {Array.from(post.contentPreview).slice(0, 30).join('')}
                      {Array.from(post.contentPreview).length > 30 ? '…' : ''}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gre-muted">
                    <span>작성자: {post.authorId}</span>
                    <span aria-hidden="true">·</span>
                    <span>조회: {post.viewCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>좋아요: {post.likeCount ?? 0}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 tabular-nums">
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
            {result?.data.length === 0 && <p className="py-6">{keyword ? '검색 결과가 없습니다.' : '게시글이 없습니다.'}</p>}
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
                    <Link key={label} href={`/community/${slug}?${searchQuery(target)}`}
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
      <PopularPostsPanel slug={slug} boardType={BOARD_TYPES[slug]} pageNo={pageNo} />
      </div>
    </ConceptPage>
  );
}
