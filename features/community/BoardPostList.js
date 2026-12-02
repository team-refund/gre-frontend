'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ConceptCard, ConceptLink, ConceptPage } from '@/components/ui/ConceptLayout';
import { listPosts } from './api/posts';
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
    <ConceptPage title={board.title} description={board.description}
      action={<ConceptLink href={`/community/create-post?board=${slug}`} primary>＋ 글쓰기</ConceptLink>}>
      <nav aria-label="게시판 분류" className="mb-6 flex flex-wrap gap-2">
        {BOARDS.map((item) => (
          <Link key={item.slug} href={`/community/${item.slug}`}
            aria-current={item.slug === slug ? 'page' : undefined}
            className={item.slug === slug ? 'gre-button gre-button-primary' : 'gre-button'}>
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
                <li key={post.postId} className="py-4">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="min-w-0 font-semibold">
                      <Link href={`/community/${slug}/detail?postId=${post.postId}`}>{post.title}</Link>
                    </h3>
                    {slug === 'question-posts' && (
                      <span className={`shrink-0 text-sm font-semibold ${post.questionStatus === 'RESOLVED'
                        ? 'text-green-600' : 'text-red-600'}`}>
                        {post.questionStatus === 'RESOLVED' ? '답변완료' : '질문중'}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-gre-muted">
                    작성자: {post.authorId} · 조회: {post.viewCount} · 작성일: {' '}
                    {new Date(post.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
                  </p>
                </li>
              ))}
            </ul>
            {result?.data.length === 0 && <p className="py-6">게시글이 없습니다.</p>}
            {result?.pager.totalPageNo > 1 && (
              <nav aria-label="게시글 페이지" className="mt-5 flex justify-center gap-2">
                {pageNo > 1 && (
                  <ConceptLink href={`/community/${slug}?pageNo=${pageNo - 1}`}>이전</ConceptLink>
                )}
                <span className="gre-button">{pageNo} / {result.pager.totalPageNo}</span>
                {pageNo < result.pager.totalPageNo && (
                  <ConceptLink href={`/community/${slug}?pageNo=${pageNo + 1}`}>다음</ConceptLink>
                )}
              </nav>
            )}
          </>
        )}
      </ConceptCard>
    </ConceptPage>
  );
}
