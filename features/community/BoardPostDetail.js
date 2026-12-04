'use client';

import { COMMUNITY_CONTENT_WIDTH, COMMUNITY_DETAIL_GRID } from './communityLayout';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ConceptBadge, ConceptCard, ConceptPage } from '@/components/ui/ConceptLayout';
import { createComment, deleteComment, deletePost, getPost, listComments, updateComment, updateQuestionStatus, getCurrentCommunityUser } from './api/posts';
import { BOARDS } from './boards';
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
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editedContent, setEditedContent] = useState('');
  const board = BOARDS.find((item) => item.slug === slug);
  const [post, setPost] = useState(null);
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
      <div className={COMMUNITY_DETAIL_GRID}>
      <div className="min-w-0">
      {post ? (
        <ConceptCard>
          <h2 className="mb-4 text-2xl font-bold leading-snug tracking-tight wrap-anywhere">
            {post.title}
          </h2>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-gre-muted">
            작성자: {post.authorId} · 조회: {post.viewCount} ·{' '}
            {new Date(post.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
          </p>
          {isPostAuthor && (
            <div className="ml-auto flex shrink-0 items-center gap-2 text-xs text-gre-muted">
              <Link className="py-1 hover:underline"
                href={`/community/create-post?board=${slug}&postId=${postId}`}>수정</Link>
              <span aria-hidden="true">·</span>
              <button className="py-1 hover:underline" onClick={handleDeletePost}>삭제</button>
            </div>
          )}
          </div>
          {slug === 'question-posts' && isPostAuthor && (
            <p className="mb-4 text-xs text-gre-muted">
              {[
                post.questionCategory && `분류: ${post.questionCategory}`,
                post.questionStatus && `질문 상태: ${QUESTION_STATUS_LABELS[post.questionStatus] ?? post.questionStatus}`,
              ].filter(Boolean).join(' · ')}
            </p>
          )}
          {slug === 'dispute-posts' && (
              <dl aria-label="피해사례 정보"
                className="mb-5 grid grid-cols-2 gap-x-8 gap-y-3 border-b border-gre-border pb-5 text-sm leading-5">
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
          <p className="mt-4 min-h-32 whitespace-pre-wrap text-sm leading-7">{post.content}</p>
        </ConceptCard>
      ) : <p role="status">{message}</p>}
      {acceptedAnswer && (
        <ConceptCard className="mt-6" title={<span className="flex items-center gap-2">
          채택된 답변 <ConceptBadge tone="success">채택됨</ConceptBadge>
        </span>}>
          <p className="text-xs text-gre-muted">
            작성자: {acceptedAnswer.authorId} ·{' '}
            {new Date(acceptedAnswer.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{acceptedAnswer.content}</p>
          <p className="mt-3 text-xs text-gre-muted">채택된 답변은 수정·삭제할 수 없습니다.</p>
          {isPostAuthor && (
            <button className="gre-button mt-3"
              onClick={() => handleQuestionStatus('OPEN', null)}>채택 취소</button>
          )}
        </ConceptCard>
      )}
      <ConceptCard className="mt-6" title={comments ? `${commentLabel} ${comments.length}개` : commentLabel}>

        <form onSubmit={handleSubmit} noValidate className="mb-5">
          <label className="gre-label">
            {commentLabel} 작성
            <textarea className="gre-field min-h-20" value={content}
              placeholder={`${commentLabel} 내용을 입력해 주세요.`}
              aria-invalid={Boolean(contentError)}
              aria-describedby={contentError ? 'comment-content-error' : undefined}
              onChange={(event) => {
                setContent(event.target.value);
                if (event.target.value.trim()) setContentError('');
              }} required disabled={isSubmitting} />
          </label>
          {contentError && <p id="comment-content-error" role="alert"
            className="mt-1 text-sm text-red-600">{contentError}</p>}
          <div className="mt-3 flex justify-end">
          <button type="submit" className="gre-button gre-button-primary"
            disabled={isSubmitting}>
            {isSubmitting ? '등록 중' : `${commentLabel} 등록`}
          </button>
          </div>
          {submitMessage && <p role="status" className="mt-2 text-sm">{submitMessage}</p>}
        </form>
        {comments ? (
          comments.length > 0 ? (
            <ul className="divide-y divide-gre-border border-y border-gre-border">
              {comments.slice(0, visibleCount).map((comment) => (
                <li key={comment.commentId} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-gre-muted">
                    작성자: {comment.authorId} ·{' '}
                    {new Date(comment.createdAt).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}
                  </p>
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
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{comment.content}</p>
                  {slug === 'question-posts' && (
                    post?.checkedCommentId === comment.commentId
                      ? <div className="mt-2">
                          <p className="text-sm font-semibold">채택된 답변</p>
                          <p className="mt-1 text-xs text-gre-muted">
                            채택된 답변은 수정·삭제할 수 없습니다.
                          </p>
                        </div>
                      : isPostAuthor && post?.checkedCommentId == null && (
                        <div className="mt-2 flex justify-end">
                          <button className="gre-button"
                            onClick={() => handleQuestionStatus('RESOLVED', comment.commentId)}>답변 채택</button>
                        </div>
                      )
                  )}
                  {currentUserId !== null && currentUserId === comment.authorId
                    && !(slug === 'question-posts' && post?.checkedCommentId === comment.commentId)
                    && editingCommentId === comment.commentId && (
                    <div>
                      <textarea className="gre-field" value={editedContent}
                        aria-label={`${commentLabel} 수정 내용`}
                        aria-invalid={Boolean(editedContentError)}
                        aria-describedby={editedContentError ? `comment-${comment.commentId}-error` : undefined}
                        onChange={(event) => {
                          setEditedContent(event.target.value);
                          if (event.target.value.trim()) setEditedContentError('');
                        }} />
                      {editedContentError && <p id={`comment-${comment.commentId}-error`} role="alert"
                        className="mt-1 text-sm text-red-600">{editedContentError}</p>}
                      <button className="gre-button"
                        onClick={() => handleSaveComment(comment.commentId)}>저장</button>
                      <button className="gre-button" onClick={() => setEditingCommentId(null)}>취소</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : <p>등록된 {commentLabel}이 없습니다.</p>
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
      <aside className="min-w-0 @4xl:sticky @4xl:top-4" aria-label="같은 게시판의 다른 글">
        <ConceptCard title={slug === 'question-posts' ? '같은 분류의 질문' : slug === 'dispute-posts' ? '같은 피해 유형의 사례' : '다른 게시글'}>
          {relatedError ? <p role="status" className="text-sm text-gre-muted">{relatedError}</p>
            : relatedPosts === null ? <p role="status" className="text-sm text-gre-muted">불러오는 중…</p>
              : relatedPosts.length === 0 ? <p className="text-sm text-gre-muted">아직 다른 글이 없습니다.</p>
                : <ul className="divide-y divide-gre-border">
                  {relatedPosts.map((item) => (
                    <li key={item.postId} className="py-3 first:pt-0">
                      <Link className="block text-sm font-medium hover:text-gre-accent"
                        href={`/community/${slug}/detail?postId=${item.postId}`}>{item.title}</Link>
                      {(item.questionStatus || item.resolutionStatus) && (
                        <p className="mt-1 text-xs text-gre-muted">
                          {QUESTION_STATUS_LABELS[item.questionStatus] || RESOLUTION_LABELS[item.resolutionStatus]}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>}
        </ConceptCard>
      </aside>
      </div>
    </ConceptPage>
  );
}
