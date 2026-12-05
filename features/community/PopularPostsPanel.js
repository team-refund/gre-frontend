'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { getPopularPosts } from './api/posts';

export default function PopularPostsPanel({ slug, boardType, pageNo }) {
  const [sort, setSort] = useState('likes');
  const [result, setResult] = useState(null);
  const anchorRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    getPopularPosts(boardType, sort, controller.signal)
      .then((posts) => {
        if (!controller.signal.aborted) setResult({ boardType, sort, posts });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ boardType, sort, error: true });
      });
    return () => controller.abort();
  }, [boardType, sort]);

  useEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let previousScroll = window.scrollY;
    let offset = 0;
    let frame = 0;
    let isActive = true;

    function updatePosition() {
      if (!isActive || !anchor.isConnected || !panel.isConnected) return;
      const initialTop = anchor.getBoundingClientRect().top + window.scrollY;
      const availableTop = Math.max(72, window.innerHeight - panel.offsetHeight - 16);
      anchor.style.setProperty('--popular-panel-top', `${Math.min(initialTop, availableTop)}px`);
    }
    function settle() {
      offset *= 0.9695;
      if (Math.abs(offset) < 0.1) offset = 0;
      panel.style.setProperty('--popular-drift', `${offset}px`);
      frame = offset ? requestAnimationFrame(settle) : 0;
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      offset = 0;
      previousScroll = window.scrollY;
      panel.style.setProperty('--popular-drift', '0px');
      updatePosition();
    }
    function followScroll() {
      const delta = window.scrollY - previousScroll;
      previousScroll = window.scrollY;
      // 탭을 클릭해 포커스가 남아 있어도 스크롤 관성은 유지
      if (reducedMotion.matches || getComputedStyle(panel).position !== 'fixed') {
        reset();
        return;
      }
      const bounds = panel.getBoundingClientRect();
      const baseTop = bounds.top - offset;
      offset = Math.max(Math.min(0, 72 - baseTop),
        Math.min(Math.max(0, window.innerHeight - 16 - baseTop - bounds.height),
          offset - delta * 0.12));
      panel.style.setProperty('--popular-drift', `${offset}px`);
      if (!frame) frame = requestAnimationFrame(settle);
    }
    const observer = new ResizeObserver(updatePosition);
    observer.observe(panel);
    observer.observe(anchor.parentElement);
    updatePosition();
    window.addEventListener('scroll', followScroll, { passive: true });
    window.addEventListener('resize', reset);
    reducedMotion.addEventListener('change', reset);
    return () => {
      isActive = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', followScroll);
      window.removeEventListener('resize', reset);
      reducedMotion.removeEventListener('change', reset);
    };
  }, []);

  const current = result?.boardType === boardType && result?.sort === sort ? result : null;
  return (
    <div ref={anchorRef} className="min-w-0">
      <aside ref={panelRef} aria-label="최근 7일 인기 글"
        className="community-panel-transition relative @4xl:fixed @4xl:top-[var(--popular-panel-top,72px)] @4xl:w-[320px] @4xl:translate-y-[var(--popular-drift,0px)]">
        <div className="mb-3 flex @4xl:absolute @4xl:right-0 @4xl:bottom-full @4xl:mb-3 @4xl:w-full">
          <Link href={`/community/create-post?board=${slug}`}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gre-accent/10 bg-gre-selection text-sm font-semibold text-gre-accent transition-colors hover:border-gre-accent/20 hover:bg-gre-accent/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gre-accent">
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-4">
              <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            글쓰기
          </Link>
        </div>
        <section className="overflow-hidden rounded-2xl border border-gre-border bg-white shadow-[0_8px_24px_rgba(30,50,100,0.06)]">
        <header className="flex items-center border-b border-gre-border bg-gre-selection/40 px-4 py-3">
          <h2 className="text-base font-semibold">최근 7일 인기 글</h2>
        </header>
        <div className="px-4 py-3">
          <div role="tablist" aria-label="인기 글 정렬" className="flex gap-1 rounded-lg bg-gre-selection/40 p-1">
            {[['likes', '좋아요순'], ['views', '조회수순']].map(([value, label]) => (
              <button key={value} id={`popular-tab-${value}`} role="tab" type="button"
                aria-selected={sort === value} aria-controls="popular-posts-content"
                onClick={() => setSort(value)}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-gre-accent ${sort === value
                  ? 'bg-white text-gre-accent shadow-sm' : 'text-gre-muted hover:text-gre-text'}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gre-muted">최근 7일 작성 · 누적 기준</p>
          <div id="popular-posts-content" role="tabpanel" aria-labelledby={`popular-tab-${sort}`}
            className="mt-2 max-h-[calc(100dvh-260px)] overflow-y-auto overscroll-contain">
            {!current ? <p role="status" className="py-5 text-sm text-gre-muted">인기 글을 불러오는 중입니다.</p>
              : current.error ? <p role="alert" className="py-5 text-sm text-gre-muted">인기 글을 불러오지 못했습니다.</p>
                : !current.posts.length ? <p className="py-5 text-sm text-gre-muted">최근 7일에 작성된 글이 없습니다.</p>
                  : <ol className="community-content-reveal-delayed divide-y divide-gre-border">
                    {current.posts.map((post, index) => (
                      <li key={post.postId}>
                        <Link href={`/community/${slug}/detail?postId=${post.postId}&pageNo=${pageNo}`}
                          className="flex items-start gap-2.5 rounded-lg px-1 py-2.5 transition-colors hover:bg-gre-selection focus-visible:outline-2 focus-visible:outline-gre-accent">
                          <span className={`w-3 shrink-0 pt-0.5 text-xs font-semibold tabular-nums ${index === 0 ? 'text-gre-accent' : 'text-gre-muted'}`}>{index + 1}</span>
                          <div className="min-w-0">
                            <h3 className="line-clamp-2 text-sm font-medium leading-5">{post.title}</h3>
                            <p className="mt-0.5 text-xs tabular-nums text-gre-muted">
                              {sort === 'likes' ? `좋아요 ${post.likeCount}` : `조회 ${post.viewCount}`}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ol>}
          </div>
        </div>
        </section>
      </aside>
    </div>
  );
}
