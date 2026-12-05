'use client';

import { COMMUNITY_CONTENT_WIDTH, COMMUNITY_DETAIL_GRID } from './communityLayout';

import { Fragment, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptBadge, ConceptCard, ConceptPage } from '@/components/ui/ConceptLayout';
import { createComment, deleteComment, deletePost, getPost, listComments, updateComment, updateQuestionStatus, getCurrentCommunityUser } from './api/posts';
import { BOARDS } from './boards';
import BoardPostForm from './BoardPostForm';
import { getRelatedPosts, getPostLikes, updatePostLike } from './api/posts';
import UpdatedTime, { formatCommunityDate } from './UpdatedTime';

// 삭제 버튼이 있던 자리에서 확인하며, 처리 중에는 중복 요청을 막습니다.
function InlineDeleteConfirmation({ onDelete, onEdit }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      if (await onDelete()) setIsConfirming(false);
    } finally {
      setIsDeleting(false);
    }
  }

  if (!isConfirming) {
    return <span className="inline-flex items-center justify-end gap-2">
      <button type="button" className="py-1 hover:underline" onClick={onEdit}>수정</button>
      <span aria-hidden="true">·</span>
      <button type="button" className="py-1 hover:underline"
        onClick={() => setIsConfirming(true)}>삭제</button>
    </span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label="삭제 확인">
      <span role="status">삭제할까요?</span>
      <button type="button" disabled={isDeleting} onClick={handleDelete}
        className="py-1 font-semibold text-red-600 hover:underline disabled:opacity-50">
        {isDeleting ? '삭제 중' : '삭제'}
      </button>
      <span aria-hidden="true">·</span>
      <button type="button" disabled={isDeleting} onClick={() => setIsConfirming(false)}
        className="py-1 hover:underline disabled:opacity-50">취소</button>
    </span>
  );
}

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

export default function BoardPostDetail({ slug, postId, pageNo = 1, searchType = 'content', keyword = '' }) {
  const listQuery = new URLSearchParams({ pageNo: String(pageNo), searchType, keyword }).toString();
  const panelTransitionRef = useRef(null);
  const commentsAreaRef = useRef(null);
  const composerSlotRef = useRef(null);
  const composerRef = useRef(null);
  const pendingCommentScrollRef = useRef(null);
  const [isComposerSticky, setIsComposerSticky] = useState(false);

  useEffect(() => {
    let frame = 0;
    let wasActive = false;
    let animation;
    function updateComposerPosition() {
      const area = commentsAreaRef.current;
      const slot = composerSlotRef.current;
      const composer = composerRef.current;
      if (!area || !slot || !composer) return;
      const bounds = area.getBoundingClientRect();
      const height = composer.getBoundingClientRect().height;
      // 제목과 첫 댓글을 읽을 공간까지 들어왔을 때 입력창을 완전히 표시합니다.
      const activationTop = window.innerHeight - height - 112;
      const isActive = bounds.top <= activationTop + (wasActive ? 24 : 0)
        && bounds.bottom > height + (wasActive ? 54 : 78);
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (isActive) {
        const slotBounds = slot.getBoundingClientRect();
        slot.style.height = `${height}px`;
        Object.assign(composer.style, {
          position: 'fixed',
          left: `${slotBounds.left}px`,
          width: `${slotBounds.width}px`,
          top: `${Math.min(window.innerHeight - height - 16, bounds.bottom - height - 24)}px`,
          zIndex: '10',
          pointerEvents: '',
        });
        if (!wasActive) {
          animation?.cancel();
          if (!reducedMotion) animation = composer.animate(
            [{ opacity: 0 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' },
          );
        }
      } else if (wasActive) {
        animation?.cancel();
        composer.style.pointerEvents = 'none';
        const restorePosition = () => {
          if (wasActive || !composer.isConnected) return;
          slot.style.height = '';
          composer.removeAttribute('style');
        };
        if (reducedMotion) requestAnimationFrame(restorePosition);
        else {
          animation = composer.animate([{ opacity: 1 }, { opacity: 0 }],
            { duration: 350, easing: 'ease-in', fill: 'forwards' });
          animation.onfinish = () => {
            restorePosition();
            animation.cancel();
          };
        }
      }
      wasActive = isActive;
      setIsComposerSticky(isActive);
    }
    function scheduleUpdate() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateComposerPosition);
    }
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    const observer = new ResizeObserver(scheduleUpdate);
    if (commentsAreaRef.current) observer.observe(commentsAreaRef.current);
    if (composerRef.current) observer.observe(composerRef.current);
    scheduleUpdate();
    return () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
      observer.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);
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
  const [likes, setLikes] = useState(null);
  const [likeError, setLikeError] = useState('');
  const [isUpdatingLike, setIsUpdatingLike] = useState(false);
  const likeRequestRef = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    getPostLikes(BOARD_TYPES[slug], postId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLikes(data);
          setLikeError('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setLikeError('좋아요 정보를 불러오지 못했습니다.');
      });
    return () => controller.abort();
  }, [slug, postId]);

  async function handlePostLike() {
    if (!likes || likeRequestRef.current) return;
    likeRequestRef.current = true;
    setIsUpdatingLike(true);
    setLikeError('');
    try {
      setLikes(await updatePostLike(BOARD_TYPES[slug], postId, likes.likedByMe));
    } catch {
      setLikeError('좋아요를 변경하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      likeRequestRef.current = false;
      setIsUpdatingLike(false);
    }
  }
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
  const [areMiddleCommentsVisible, setAreMiddleCommentsVisible] = useState(false);
  const displayedComments = !comments || comments.length <= 8 || areMiddleCommentsVisible
    ? comments : [...comments.slice(0, 5), ...comments.slice(-3)];
  useEffect(() => {
    const id = pendingCommentScrollRef.current;
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      const item = document.getElementById(`community-comment-${id}`);
      if (!item) return;
      item.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'center',
      });
      pendingCommentScrollRef.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [comments, areMiddleCommentsVisible]);
  const [content, setContent] = useState('');
  const [contentError, setContentError] = useState('');
  const [editedContentError, setEditedContentError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');
  useEffect(() => {
    if (submitMessage !== `${commentLabel}이 등록되었습니다.`) return;
    const timer = setTimeout(() => setSubmitMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [submitMessage, commentLabel]);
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
          setAreMiddleCommentsVisible(false);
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
  }

  function handleCollapseComments() {
    setAreMiddleCommentsVisible(false);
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
      const saved = await createComment(BOARD_TYPES[slug], postId, content);
      setContent('');
      setSubmitMessage(`${commentLabel}이 등록되었습니다.`);
      const data = await listComments(BOARD_TYPES[slug], postId);
      pendingCommentScrollRef.current = saved.commentId;
      setComments(data);
    } catch {
      setSubmitMessage(`${commentLabel} 등록 또는 목록 갱신에 실패했습니다. 목록을 확인해 주세요.`);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeletePost() {
    try {
      await deletePost(BOARD_TYPES[slug], postId);
      router.push(`/community/${slug}?${listQuery}`);
      return true;
    } catch {
      setSubmitMessage('게시글을 삭제하지 못했습니다. 작성 권한을 확인해 주세요.');
      return false;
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
    try {
      await deleteComment(commentId);
      await refreshComments();
      return true;
    } catch {
      setSubmitMessage(`${commentLabel}을 삭제하지 못했습니다.`);
      return false;
    }
  }

  // 이전 전환은 끝내고 마지막 선택에 맞춰 패널을 순서대로 전환합니다.
  function changePostEditing(isEditing) {
    panelTransitionRef.current?.skipTransition();
    if (!document.startViewTransition
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsEditingPost(isEditing);
      return;
    }
    const transition = document.startViewTransition(() => {
      flushSync(() => setIsEditingPost(isEditing));
    });
    panelTransitionRef.current = transition;
    transition.finished.finally(() => {
      if (panelTransitionRef.current === transition) panelTransitionRef.current = null;
    });
  }

  return (
    <ConceptPage community compact contentWidth={COMMUNITY_CONTENT_WIDTH} title={board.title}
      navigation={<Link href={`/community/${slug}?${listQuery}`}
        className="text-sm text-gre-muted hover:text-gre-accent hover:underline">← 목록으로</Link>}>
      <div className={isEditingPost ? '' : COMMUNITY_DETAIL_GRID}>
      <div className="min-w-0">
      {isEditingPost ? (
        <BoardPostForm key={`${slug}/${postId}`} slug={slug} postId={postId} embedded initialPost={post}
          onCancel={() => changePostEditing(false)}
          onSaved={(values) => {
            setPost((previous) => ({ ...previous, ...values }));
            changePostEditing(false);
          }} />
      ) : post ? (
        <ConceptCard>
          <h2 className="mb-3 text-2xl font-bold leading-snug tracking-tight wrap-anywhere">
            {post.title}
          </h2>
          <div className="mb-4 flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-gre-border pb-3">
          <p className="text-xs text-gre-muted">
            작성자: {post.authorId} · 조회: {post.viewCount} ·{' '}
            {formatCommunityDate(post.createdAt)}
            <UpdatedTime createdAt={post.createdAt} updatedAt={post.updatedAt} />
          </p>
          {isPostAuthor && (
            <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-gre-muted">
              <InlineDeleteConfirmation key={`${slug}/${postId}`} onDelete={handleDeletePost}
                onEdit={() => changePostEditing(true)} />
            </div>
          )}
          </div>
          {slug === 'question-posts' && isPostAuthor && (
            <p className="mb-5 flex min-h-11 items-center rounded-xl bg-gre-canvas px-4 py-2 text-sm text-gre-text">
              {[
                post.questionCategory && `분류: ${post.questionCategory}`,
                post.questionStatus && `질문 상태: ${QUESTION_STATUS_LABELS[post.questionStatus] ?? post.questionStatus}`,
              ].filter(Boolean).join(' · ')}
            </p>
          )}
          {slug === 'dispute-posts' && (
              <dl aria-label="피해사례 정보"
                className="mb-5 grid grid-cols-1 gap-x-6 gap-y-1.5 rounded-xl bg-gre-canvas px-4 py-2 text-sm leading-5 @xl:grid-cols-2">
                {[
                  ['판매자', post.merchantName],
                  ['피해 유형', post.disputeType],
                  ['구매 사이트', post.purchaseSite],
                  ['해결 상태', RESOLUTION_LABELS[post.resolutionStatus] ?? post.resolutionStatus],
                ].map(([label, value]) => (
                  <div key={label} className="grid h-7 min-w-0 grid-cols-[6rem_minmax(0,1fr)] items-center gap-2">
                    <dt className="shrink-0 font-medium">{label}:</dt>
                    <dd className="min-w-0 truncate" title={value || undefined}>
                      {label === '해결 상태' ? (
                        <ConceptBadge tone={post.resolutionStatus === 'RESOLVED' ? 'success' : 'approval'}>
                          {value}
                        </ConceptBadge>
                      ) : value || '—'}
                    </dd>
                  </div>
                ))}
              </dl>
          )}
          <p className="mt-4 min-h-16 whitespace-pre-wrap wrap-anywhere text-sm leading-7 text-slate-700">{post.content}</p>
          <div className="mt-5 flex items-center justify-center">
            <button type="button" onClick={handlePostLike}
              disabled={!likes || isUpdatingLike} aria-pressed={likes?.likedByMe ?? false}
              title={likes?.likedByMe ? '좋아요 취소' : '좋아요 누르기'}
              className={`group inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gre-accent disabled:opacity-50 ${likes?.likedByMe
                ? 'border-gre-accent/20 bg-gre-accent/10 text-gre-accent'
                : 'border-gre-border bg-white text-gre-muted hover:border-gre-accent/30 hover:text-gre-accent'}`}>
              <svg aria-hidden="true" viewBox="0 0 24 24"
                className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-active:scale-125"
                fill={likes?.likedByMe ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7">
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
              </svg>
              좋아요
              <span aria-live="polite"
                className="ml-1 min-w-6 border-l border-current/20 pl-3 text-center tabular-nums">
                {likes ? likes.likeCount : '…'}
              </span>
            </button>
          </div>
          {likeError && <p role="alert" className="mt-2 text-center text-xs text-red-600">{likeError}</p>}
        </ConceptCard>
      ) : <p role="status">{message}</p>}
      <div className={isEditingPost ? '@4xl:w-[calc(100%-320px-1.5rem)]' : ''}>
      {acceptedAnswer && (
        <section aria-label="채택된 답변" className="mt-4 rounded-xl border border-emerald-200 border-l-[3px] border-l-emerald-500 bg-emerald-50/70 px-3 py-2">
          <h3 className="mb-1 text-sm font-bold text-emerald-800"
            title="채택된 답변은 수정·삭제할 수 없습니다.">✓ 채택된 답변</h3>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gre-muted">
          <p>
            작성자: {acceptedAnswer.authorId} ·{' '}
            {formatCommunityDate(acceptedAnswer.createdAt)}
            <UpdatedTime createdAt={acceptedAnswer.createdAt} updatedAt={acceptedAnswer.updatedAt} />
          </p>
          {isPostAuthor && (
            <button className="py-1 hover:underline focus-visible:outline-2 focus-visible:outline-gre-accent"
              onClick={() => handleQuestionStatus('OPEN', null)}>채택 취소</button>
          )}
          </div>
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-7">{acceptedAnswer.content}</p>
        </section>
      )}
      <div ref={commentsAreaRef} className="mt-6">
      <ConceptCard title={comments ? `${commentLabel} ${comments.length}개` : commentLabel}>

        {comments ? (
          comments.length > 0 ? (
            <ul className="space-y-3">
              {displayedComments.map((comment, index) => (
                <Fragment key={comment.commentId}>
                {comments.length > 8 && !areMiddleCommentsVisible && index === 5 && (
                  <li className="py-1 text-center">
                    <button type="button" aria-expanded={false}
                      className="rounded-lg px-4 py-2 text-xs font-semibold text-gre-accent hover:bg-gre-selection focus-visible:outline-2 focus-visible:outline-gre-accent"
                      disabled={isSubmitting}
                      onClick={() => setAreMiddleCommentsVisible(true)}>
                      {`··· 중간 ${commentLabel} ${comments.length - 8}개 더보기 ···`}
                    </button>
                  </li>
                )}
                <li key={comment.commentId} id={`community-comment-${comment.commentId}`} className="scroll-mt-20">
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
                    {comment.authorId === currentUserId && comment.authorId !== post?.authorId && (
                      <span className="mr-1 rounded bg-gre-selection px-1.5 py-0.5 font-semibold text-gre-accent">
                        내 {commentLabel}
                      </span>
                    )}
                    ·{' '}
                    {formatCommunityDate(comment.createdAt)}
                    <UpdatedTime createdAt={comment.createdAt} updatedAt={comment.updatedAt} />
                  </p>
                  <div className="ml-auto flex shrink-0 items-center gap-3">
                  {currentUserId !== null && currentUserId === comment.authorId
                    && !(slug === 'question-posts' && post?.checkedCommentId === comment.commentId)
                    && editingCommentId !== comment.commentId && (
                      <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-gre-muted">
                        <InlineDeleteConfirmation onDelete={() => handleDeleteComment(comment.commentId)} onEdit={() => {
                          setEditingCommentId(comment.commentId);
                          setEditedContent(comment.content);
                          setEditedContentError('');
                        }} />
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
                </Fragment>
              ))}
              {comments.length > 8 && areMiddleCommentsVisible && (
                <li className="pt-1 text-center">
                  <button type="button" aria-expanded={true} disabled={isSubmitting}
                    onClick={handleCollapseComments}
                    className="rounded-lg px-4 py-2 text-xs font-semibold text-gre-accent hover:bg-gre-selection focus-visible:outline-2 focus-visible:outline-gre-accent">
                    중간 {commentLabel} 접기
                  </button>
                </li>
              )}
            </ul>
          ) : <p className="py-6 text-center text-sm text-gre-muted">등록된 {commentLabel}이 없습니다.</p>
        ) : <p role="status">{commentMessage || `${commentLabel}을 불러오는 중입니다.`}</p>}
        {comments && commentMessage && <p role="status" className="mt-2 text-sm">{commentMessage}</p>}

        <div ref={composerSlotRef} className="mt-4">
        <div ref={composerRef} className={`rounded-xl bg-white ${isComposerSticky
          ? 'shadow-[0_4px_20px_rgb(41_63_135/10%)]' : ''}`}>
        <form onSubmit={handleSubmit} noValidate className="rounded-xl border border-gre-border
          bg-white px-3 py-2 focus-within:border-gre-accent/40 focus-within:ring-2 focus-within:ring-gre-accent/10">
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
        {submitMessage && <p role="status" className="mt-2 text-sm text-gre-muted">{submitMessage}</p>}
        </div>
        </div>

      </ConceptCard>
      </div>
      </div>
      </div>
      <div ref={relatedAnchorRef} className={isEditingPost ? 'hidden' : 'min-w-0'}>
      <aside ref={relatedPanelRef}
        className="community-panel-transition min-w-0 rounded-2xl shadow-[0_8px_24px_rgba(30,50,100,0.06)] @4xl:fixed @4xl:w-[320px] @4xl:top-[var(--related-panel-top,16px)]
          @4xl:max-h-[calc(100dvh-2rem)] @4xl:overflow-y-auto
          @4xl:motion-safe:translate-y-[var(--related-drift,0px)]"
        aria-label="같은 게시판의 다른 글">
        <section className="overflow-hidden rounded-2xl border border-gre-border bg-white">
          <header className="flex shrink-0 items-center border-b border-gre-border bg-gre-selection/40 px-4 py-3">
            <h2 className="text-base font-semibold">
              {slug === 'question-posts' ? '같은 분류의 질문' : slug === 'dispute-posts' ? '같은 피해 유형의 사례' : '다른 게시글'}
            </h2>
          </header>
          <div className="px-4 py-3">
          {relatedError ? <p role="status" className="text-sm text-gre-muted">{relatedError}</p>
            : relatedPosts === null ? <p role="status" className="text-sm text-gre-muted">불러오는 중…</p>
              : relatedPosts.length === 0 ? <p className="text-sm text-gre-muted">아직 다른 글이 없습니다.</p>
                : <ul className="community-content-reveal-delayed divide-y divide-gre-border">
                  {relatedPosts.map((item) => (
                    <li key={item.postId}>
                      <Link className="block rounded-lg px-1 py-2.5 transition-colors
                        hover:bg-gre-selection hover:text-gre-accent focus-visible:outline-2 focus-visible:outline-gre-accent"
                        href={`/community/${slug}/detail?postId=${item.postId}&${listQuery}`}>
                      <h3 className="line-clamp-2 text-sm font-medium leading-5">{item.title}</h3>
                      {(item.questionStatus || item.resolutionStatus) && (
                        <p className="mt-0.5 text-xs text-gre-muted">
                          {QUESTION_STATUS_LABELS[item.questionStatus] || RESOLUTION_LABELS[item.resolutionStatus]}
                        </p>
                      )}
                      </Link>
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
