'use client';

import { COMMUNITY_CONTENT_WIDTH, COMMUNITY_DETAIL_GRID } from './communityLayout';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptBadge, ConceptCard, ConceptPage } from '@/components/ui/ConceptLayout';
import { createComment, deleteComment, deletePost, getPost, listComments, updateComment, updateQuestionStatus, getCurrentCommunityUser } from './api/posts';
import { BOARDS } from './boards';
import BoardPostForm from './BoardPostForm';
import { getRelatedPosts } from './api/posts';

const BOARD_TYPES = {
  'free-posts': 'free',
  'question-posts': 'questions',
  'dispute-posts': 'disputes',
};

const RESOLUTION_LABELS = {
  IN_PROGRESS: '진행 중',
  RESOLVED: '해결 완료',
};

const QUESTION_STATUS_LABELS = {
  OPEN: '질문중',
  RESOLVED: '답변완료',
};

export default function BoardPostDetail({ slug, postId }) {
  const commentLabel = slug === 'question-posts' ? '답변' : '댓글';
  const router = useRouter();
  const postRequest = useRef(null);
  const relatedPanelRef = useRef(null);
  const relatedAnchorRef = useRef(null);
  useEffect(() => {
    const anchor = relatedAnchorRef.current;
    const panel = relatedPanelRef.current;
    if (!anchor || !panel) return;
    let isActive = true;
    function updatePosition() {
      // 화면 전환 뒤 남아 있는 observer 콜백에서는 제거된 요소를 측정하지 않음
      if (!isActive || !anchor.isConnected || !panel.isConnected) return;
      const initialTop = anchor.getBoundingClientRect().top + window.scrollY;
      const panelHeight = panel.getBoundingClientRect().height;
      const availableTop = Math.max(16, window.innerHeight - panelHeight - 16);
      anchor.style.setProperty('--related-panel-top', `${Math.min(initialTop, availableTop)}px`);
    }
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(panel);
    observer.observe(anchor.parentElement);
    window.addEventListener('resize', updatePosition);
    return () => {
      isActive = false;
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, []);
  useEffect(() => {
    const panel = relatedPanelRef.current;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let previousScroll = window.scrollY;
    let offset = 0;
    let frame = 0;

    function settle() {
      offset *= 0.9695;
      if (Math.abs(offset) < 0.1) offset = 0;
      panel.style.setProperty('--related-drift', `${offset}px`);
      frame = offset ? requestAnimationFrame(settle) : 0;
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      offset = 0;
      previousScroll = window.scrollY;
      panel.style.setProperty('--related-drift', '0px');
    }

    function followScroll() {
      const delta = window.scrollY - previousScroll;
      previousScroll = window.scrollY;
      if (reducedMotion.matches || panel.contains(document.activeElement)
          || getComputedStyle(panel).position !== 'fixed') {
        reset();
        return;
      }
      // 현재 이동값을 제외한 기본 위치에서 화면 위아래 여유만큼 이동 허용
      const bounds = panel.getBoundingClientRect();
      const baseTop = bounds.top - offset;
      const minimumOffset = Math.min(0, 16 - baseTop);
      const maximumOffset = Math.max(0, window.innerHeight - 16 - baseTop - bounds.height);
      offset = Math.max(minimumOffset, Math.min(maximumOffset, offset - delta * 0.12));
      panel.style.setProperty('--related-drift', `${offset}px`);
      if (!frame) frame = requestAnimationFrame(settle);
    }

    window.addEventListener('scroll', followScroll, { passive: true });
    window.addEventListener('resize', reset);
    reducedMotion.addEventListener('change', reset);
    panel.addEventListener('focusin', reset);
    return () => {
      window.removeEventListener('scroll', followScroll);
      window.removeEventListener('resize', reset);
      reducedMotion.removeEventListener('change', reset);
      panel.removeEventListener('focusin', reset);
      reset();
    };
  }, []);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editedContent, setEditedContent] = useState('');
  const board = BOARDS.find((item) => item.slug === slug);
  const [post, setPost] = useState(null);
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [relatedPosts, setRelatedPosts] = useState(null);
  const [relatedError, setRelatedError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getRelatedPosts(BOARD_TYPES[slug], postId, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setRelatedPosts(items);
          setRelatedError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setRelatedError('다른 글을 불러오지 못했습니다.');
      });
    return () => controller.abort();
  }, [slug, postId]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const isPostAuthor = currentUserId !== null && currentUserId === post?.authorId;
  const [comments, setComments] = useState(null);
  const acceptedAnswer = slug === 'question-posts'
    ? comments?.find((comment) => comment.commentId === post?.checkedCommentId)
    : null;
  const [visibleCount, setVisibleCount] = useState(10);
  const [content, setContent] = useState('');
  const [contentError, setContentError] = useState('');
  const [editedContentError, setEditedContentError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');
  const [commentMessage, setCommentMessage] = useState('');
  const [message, setMessage] = useState('게시글을 불러오는 중입니다.');
  useEffect(() => {
    let isActive = true;
    async function loadPost() {
      try {
        const key = `${slug}/${postId}`;
        // 개발 모드에서 Effect가 다시 실행돼도 같은 화면의 상세 요청은 한 번만 전송
        // 다른 게시글로 이동하거나 새로고침으로 다시 진입하면 새로운 요청을 사용
        if (postRequest.current?.key !== key) {
          postRequest.current = { key, promise: getPost(BOARD_TYPES[slug], postId) };
        }
        const data = await postRequest.current.promise;
        if (isActive) setPost(data);
      } catch {
        if (isActive) setMessage('게시글을 불러오지 못했습니다.');
      }
    }
    loadPost();
    async function loadCurrentUser() {
      try {
        const user = await getCurrentCommunityUser();
        if (isActive) setCurrentUserId(user.userId);
      } catch {
        if (isActive) setCurrentUserId(null);
      }
    }
    loadCurrentUser();
    async function loadComments() {
      try {
        const data = await listComments(BOARD_TYPES[slug], postId);
        if (isActive) {
          setComments(data);
          setVisibleCount(10);
        }
      } catch {
        if (isActive) setCommentMessage(`${commentLabel}을 불러오지 못했습니다.`);
      }
    }
    loadComments();
    return () => { isActive = false; };
  }, [slug, postId, commentLabel]);
  async function refreshComments() {
    const data = await listComments(BOARD_TYPES[slug], postId);
    setComments(data);
    setVisibleCount((previous) => Math.max(10, Math.min(previous, data.length)));
  }

  function handleLoadMore() {
    setVisibleCount((previous) => Math.min(previous + 10, comments.length));
  }
  function handleCollapseComments() {
    setVisibleCount(10);
    setEditingCommentId(null);
    setEditedContentError('');
    setCommentMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!content.trim()) {
      setContentError(`${commentLabel} 내용을 입력해 주세요.`);
      return;
    }
    setContentError('');
    setIsSubmitting(true);
    setSubmitMessage('');
    try {
      await createComment(BOARD_TYPES[slug], postId, content);
      setContent('');
      setSubmitMessage(`${commentLabel}이 등록되었습니다.`);
      await refreshComments();
    } catch {
      setSubmitMessage(`${commentLabel} 등록 또는 목록 갱신에 실패했습니다. 목록을 확인해 주세요.`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeletePost() {
    if (!window.confirm('게시글을 삭제할까요?')) return;
    try {
      await deletePost(BOARD_TYPES[slug], postId);
      router.push(`/community/${slug}`);
    } catch {
      setSubmitMessage('게시글을 삭제하지 못했습니다. 작성 권한을 확인해 주세요.');
    }
  }

  async function handleQuestionStatus(status, commentId) {
    try {
      setPost(await updateQuestionStatus(postId, status, commentId));
      setSubmitMessage('질문 상태를 변경했습니다.');
    } catch {
      setSubmitMessage('질문 상태를 변경하지 못했습니다. 작성 권한을 확인해 주세요.');
    }
  }

  async function handleSaveComment(commentId) {
    if (!editedContent.trim()) {
      setEditedContentError(`${commentLabel} 내용을 입력해 주세요.`);
      return;
    }
    setEditedContentError('');
    try {
      await updateComment(commentId, editedContent);
      setEditingCommentId(null);
      await refreshComments();
    } catch {
      setSubmitMessage(`${commentLabel}을 수정하지 못했습니다.`);
    }
  }

  async function handleDeleteComment(commentId) {
    if (!window.confirm(`${commentLabel}을 삭제할까요?`)) return;
    try {
      await deleteComment(commentId);
      await refreshComments();
    } catch {
      setSubmitMessage(`${commentLabel}을 삭제하지 못했습니다.`);
    }
  }

  return (
    <ConceptPage community contentWidth={COMMUNITY_CONTENT_WIDTH} title={board.title}
      navigation={<Link href={`/community/${slug}`}
        className="text-sm text-gre-muted hover:text-gre-accent hover:underline">← 목록으로</Link>}>
      <div className={isEditingPost ? '' : COMMUNITY_DETAIL_GRID}>
      <div className="min-w-0">
      {isEditingPost ? (
        <BoardPostForm key={`${slug}/${postId}`} slug={slug} postId={postId} embedded initialPost={post}
          onCancel={() => setIsEditingPost(false)}
          onSaved={(values) => {
            setPost((previous) => ({ ...previous, ...values }));
            setIsEditingPost(false);
          }} />
      ) : post ? (
        <ConceptCard>
          <h2 className="mb-4 text-2xl font-bold leading-snug tracking-tight wrap-anywhere">
            {post.title}
          </h2>
          <div className="mb-5 flex min-h-[45px] flex-wrap items-center justify-between gap-2 border-b border-gre-border pb-4">
          <p className="text-xs text-gre-muted">
            작성자: {post.authorId} · 조회: {post.viewCount} ·{' '}
            {new Date(post.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
          </p>
          {isPostAuthor && (
            <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-gre-muted">
              <button className="py-1 hover:underline"
                onClick={() => setIsEditingPost(true)}>수정</button>
              <span aria-hidden="true">·</span>
              <button className="py-1 hover:underline" onClick={handleDeletePost}>삭제</button>
            </div>
          )}
          </div>
          {slug === 'question-posts' && isPostAuthor && (
            <p className="mb-4 flex min-h-7 items-center text-xs text-gre-muted">
              {[
                post.questionCategory && `분류: ${post.questionCategory}`,
                post.questionStatus && `질문 상태: ${QUESTION_STATUS_LABELS[post.questionStatus] ?? post.questionStatus}`,
              ].filter(Boolean).join(' · ')}
            </p>
          )}
          {slug === 'dispute-posts' && (
              <dl aria-label="피해사례 정보"
                className="mb-5 grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl bg-gre-canvas p-4 text-sm leading-5">
                {[
                  ['판매자', post.merchantName],
                  ['피해 유형', post.disputeType],
                  ['구매 사이트', post.purchaseSite],
                  ['해결 상태', RESOLUTION_LABELS[post.resolutionStatus] ?? post.resolutionStatus],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="flex min-w-0 items-start gap-2">
                    <dt className="shrink-0 font-medium">{label}:</dt>
                    <dd className="min-w-0 wrap-anywhere">
                      {label === '해결 상태' ? (
                        <ConceptBadge tone={post.resolutionStatus === 'RESOLVED' ? 'success' : 'approval'}>
                          {value}
                        </ConceptBadge>
                      ) : value}
                    </dd>
                  </div>
                ))}
              </dl>
          )}
          <p className="mt-4 min-h-16 whitespace-pre-wrap wrap-anywhere text-sm leading-8">{post.content}</p>
        </ConceptCard>
      ) : <p role="status">{message}</p>}
      <div className={isEditingPost ? '@4xl:w-[calc(100%-320px-1.5rem)]' : ''}>
      {acceptedAnswer && (
        <section aria-label="채택된 답변" className="mt-4 rounded-xl rounded-tl-sm border border-gre-accent/20 bg-gre-selection/50 px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gre-muted">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="font-semibold text-gre-accent" title="채택된 답변은 수정·삭제할 수 없습니다.">✓ 채택된 답변</h3>
          <p>
            작성자: {acceptedAnswer.authorId} ·{' '}
            {new Date(acceptedAnswer.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
          </p>
          </div>
          {isPostAuthor && (
            <button className="py-1 hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent"
              onClick={() => handleQuestionStatus('OPEN', null)}>채택 취소</button>
          )}
          </div>
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-7">{acceptedAnswer.content}</p>
        </section>
      )}
      <ConceptCard className="mt-6" title={comments ? `${commentLabel} ${comments.length}개` : commentLabel}>

        <form onSubmit={handleSubmit} noValidate className="mb-5 rounded-xl border border-gre-border
          bg-gre-canvas/60 px-3 py-2 focus-within:border-gre-accent/40 focus-within:ring-2 focus-within:ring-gre-accent/10">
          <div className="flex items-start gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{commentLabel} 작성</span>
            <textarea rows={1} className="block min-h-8 w-full resize-y border-0 bg-transparent
              py-1 text-sm leading-6 placeholder:text-gre-muted focus-visible:outline-none" value={content}
              placeholder={`${commentLabel} 내용을 입력해 주세요.`}
              aria-invalid={Boolean(contentError)}
              aria-describedby={contentError ? 'comment-content-error' : undefined}
              onChange={(event) => {
                setContent(event.target.value);
                if (event.target.value.trim()) setContentError('');
              }} required disabled={isSubmitting} />
          </label>
          <button type="submit" className="min-h-8 shrink-0 rounded-lg bg-gre-accent px-3
            text-xs font-semibold text-white hover:brightness-95 focus-visible:outline-2
            focus-visible:outline-gre-accent focus-visible:outline-offset-2 disabled:opacity-50"
            disabled={isSubmitting}>
            {isSubmitting ? '등록 중' : '등록'}
          </button>
          </div>
          {contentError && <p id="comment-content-error" role="alert"
            className="mt-1 text-sm text-red-600">{contentError}</p>}
        </form>
        {submitMessage && <p role="status" className="mb-3 text-sm text-gre-muted">{submitMessage}</p>}
        {comments ? (
          comments.length > 0 ? (
            <ul className="divide-y divide-gre-border border-y border-gre-border">
              {comments.slice(0, visibleCount).map((comment) => (
                <li key={comment.commentId} className="py-3">
                  <div className={`rounded-xl px-3 py-2 focus-within:ring-1 focus-within:ring-gre-accent/40 ${
                    comment.authorId === post?.authorId
                      ? 'rounded-tl-sm bg-gre-selection'
                      : comment.authorId === currentUserId
                        ? 'rounded-tr-sm border border-gre-accent/40 bg-white'
                        : 'bg-gre-canvas'
                  }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-gre-muted">
                    작성자: {comment.authorId}{' '}
                    {comment.authorId === post?.authorId && (
                      <span className="mr-1 rounded bg-white/70 px-1.5 py-0.5 font-semibold text-gre-accent">
                        글쓴이
                      </span>
                    )}
                    {comment.authorId === currentUserId && (
                      <span className="mr-1 rounded bg-gre-selection px-1.5 py-0.5 font-semibold text-gre-accent">
                        내 댓글
                      </span>
                    )}
                    ·{' '}
                    {new Date(comment.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
                  </p>
                  <div className="ml-auto flex shrink-0 items-center gap-3">
                  {currentUserId !== null && currentUserId === comment.authorId
                    && !(slug === 'question-posts' && post?.checkedCommentId === comment.commentId)
                    && editingCommentId !== comment.commentId && (
                      <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-gre-muted">
                        <button className="py-1 hover:underline" onClick={() => {
                          setEditingCommentId(comment.commentId);
                          setEditedContent(comment.content);
                          setEditedContentError('');
                        }}>수정</button>
                        <span aria-hidden="true">·</span>
                        <button className="py-1 hover:underline"
                          onClick={() => handleDeleteComment(comment.commentId)}>삭제</button>
                      </div>
                    )}
                  {editingCommentId === comment.commentId && currentUserId === comment.authorId && (
                    <div className="flex items-center gap-2 text-xs">
                      <button className="rounded py-1 font-semibold text-gre-accent hover:underline
                        focus-visible:outline-2 focus-visible:outline-gre-accent"
                        onClick={() => handleSaveComment(comment.commentId)}>저장</button>
                      <span aria-hidden="true" className="text-gre-muted">·</span>
                      <button className="rounded py-1 text-gre-muted hover:underline
                        focus-visible:outline-2 focus-visible:outline-gre-accent"
                        onClick={() => setEditingCommentId(null)}>취소</button>
                    </div>
                  )}
                  {slug === 'question-posts' && (
                    post?.checkedCommentId === comment.commentId
                      ? <div>
                          <span className="text-xs font-semibold text-gre-accent"
                            title="채택된 답변은 수정·삭제할 수 없습니다.">✓ 채택된 답변</span>
                        </div>
                      : isPostAuthor && post?.checkedCommentId == null && (
                        <div>
                          <button className="rounded py-1
                            text-xs font-semibold text-gre-accent hover:underline
                            focus-visible:outline-2 focus-visible:outline-gre-accent"
                            aria-label="이 답변 채택"
                            onClick={() => handleQuestionStatus('RESOLVED', comment.commentId)}>✓ 채택</button>
                        </div>
                      )
                  )}
                  </div>
                  </div>
                  {editingCommentId !== comment.commentId && (
                    <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-7">{comment.content}</p>
                  )}
                  {currentUserId !== null && currentUserId === comment.authorId
                    && !(slug === 'question-posts' && post?.checkedCommentId === comment.commentId)
                    && editingCommentId === comment.commentId && (
                    <div className="mt-1">
                      <textarea rows={1} autoFocus
                        className="field-sizing-content block min-h-8 w-full resize-none
                          bg-transparent py-1 text-sm leading-7 outline-none"
                        value={editedContent}
                        aria-label={`${commentLabel} 수정 내용`}
                        aria-invalid={Boolean(editedContentError)}
                        aria-describedby={editedContentError ? `comment-${comment.commentId}-error` : undefined}
                        onChange={(event) => {
                          setEditedContent(event.target.value);
                          if (event.target.value.trim()) setEditedContentError('');
                        }} />
                    </div>
                  )}
                  {editingCommentId === comment.commentId && editedContentError && (
                    <p id={`comment-${comment.commentId}-error`} role="alert"
                      className="mt-1 text-xs text-red-600">{editedContentError}</p>
                  )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="py-6 text-center text-sm text-gre-muted">등록된 {commentLabel}이 없습니다.</p>
        ) : <p role="status">{commentMessage || `${commentLabel}을 불러오는 중입니다.`}</p>}
        {comments && comments.length > 10 && (
          <div className="mt-4 flex justify-center gap-2">
            {visibleCount < comments.length && (
            <button type="button" className="gre-button" disabled={isSubmitting}
              onClick={handleLoadMore}>
              {commentLabel} 더보기
            </button>
            )}
            {visibleCount > 10 && (
              <button type="button" className="gre-button" disabled={isSubmitting}
                onClick={handleCollapseComments}>{commentLabel} 목록 접기</button>
            )}
          </div>
        )}
        {comments && commentMessage && <p role="status" className="mt-2 text-sm">{commentMessage}</p>}

      </ConceptCard>
      </div>
      </div>
      <div ref={relatedAnchorRef} className={isEditingPost ? 'hidden' : 'min-w-0'}>
      <aside ref={relatedPanelRef}
        className="min-w-0 rounded-2xl shadow-[0_8px_30px_rgb(41_63_135/7%)] @4xl:fixed @4xl:w-[320px] @4xl:top-[var(--related-panel-top,16px)]
          @4xl:max-h-[calc(100dvh-2rem)] @4xl:overflow-y-auto
          @4xl:motion-safe:translate-y-[var(--related-drift,0px)]"
        aria-label="같은 게시판의 다른 글">
        <section className="community-panel-transition overflow-hidden rounded-2xl border border-gre-border bg-white">
          <header className="flex h-[69px] shrink-0 items-center border-b border-gre-border bg-linear-to-br from-gre-selection to-white px-5 py-4">
            <h2 className="text-base font-bold tracking-tight">
              {slug === 'question-posts' ? '같은 분류의 질문' : slug === 'dispute-posts' ? '같은 피해 유형의 사례' : '다른 게시글'}
            </h2>
          </header>
          <div className="p-4">
          {relatedError ? <p role="status" className="text-sm text-gre-muted">{relatedError}</p>
            : relatedPosts === null ? <p role="status" className="text-sm text-gre-muted">불러오는 중…</p>
              : relatedPosts.length === 0 ? <p className="text-sm text-gre-muted">아직 다른 글이 없습니다.</p>
                : <ul className="divide-y divide-gre-border">
                  {relatedPosts.map((item) => (
                    <li key={item.postId} className="py-3 first:pt-0 last:pb-0">
                      <Link className="block rounded-lg px-2 py-1.5 text-sm font-medium leading-relaxed
                        hover:bg-gre-selection hover:text-gre-accent focus-visible:outline-2 focus-visible:outline-gre-accent"
                        href={`/community/${slug}/detail?postId=${item.postId}`}>{item.title}</Link>
                      {(item.questionStatus || item.resolutionStatus) && (
                        <p className="mt-1 px-2 text-xs text-gre-muted">
                          {QUESTION_STATUS_LABELS[item.questionStatus] || RESOLUTION_LABELS[item.resolutionStatus]}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>}
          </div>
        </section>
      </aside>
      </div>
      </div>
    </ConceptPage>
  );
}
