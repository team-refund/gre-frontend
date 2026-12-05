import { httpClient } from '@/lib/api/httpClient';

export async function getPopularPosts(boardType, sort, signal) {
  const { data } = await httpClient(`/api/community/${boardType}/posts/popular`, {
    params: { sort }, signal,
  });
  return data;
}

export async function getPostLikes(boardType, postId, signal) {
  const { data } = await httpClient(`/api/community/${boardType}/posts/${postId}/likes`, { signal });
  return data;
}

export async function updatePostLike(boardType, postId, likedByMe) {
  const { data } = await httpClient(`/api/community/${boardType}/posts/${postId}/likes`, {
    method: likedByMe ? 'DELETE' : 'POST',
  });
  return data;
}

export async function getRelatedPosts(boardType, postId, signal) {
  const { data } = await httpClient(`/api/community/${boardType}/posts/${postId}/related`, { signal });
  return data;
}

export async function generatePostDraft(caseId, boardType, revision) {
  const { data } = await httpClient('/api/community/post-drafts', {
    method: 'POST',
    data: { caseId, boardType, ...revision },
  });
  return data.content;
}

export async function polishPostDraft(boardType, currentContent, instructions) {
  const { data } = await httpClient('/api/community/post-drafts/polish', {
    method: 'POST',
    data: { boardType, currentContent, instructions },
  });
  return data;
}

export async function getMyCases(page = 0) {
  const response = await httpClient('/api/cases', { method: 'GET', params: { page } });
  return response.data;
}

export async function getMyCase(caseId) {
  const response = await httpClient(`/api/cases/${encodeURIComponent(caseId)}`, { method: 'GET' });
  return response.data;
}

export async function getCommunityPreview() {
  const response = await httpClient('/api/community/preview', { method: 'GET' });
  return response.data;
}

export async function getCurrentCommunityUser() {
  const response = await httpClient('/api/community/me', { method: 'GET' });
  return response.data;
}

export async function updateQuestionStatus(postId, questionStatus, checkedCommentId) {
  const response = await httpClient(
    `/api/community/questions/posts/${postId}/status`,
    { method: 'PUT', data: { questionStatus, checkedCommentId } },
  );
  return response.data;
}

export async function savePost(boardType, postId, data) {
  const path = `/api/community/${boardType}/posts${postId ? `/${postId}` : ''}`;
  const response = await httpClient(path, { method: postId ? 'PUT' : 'POST', data });
  return response.data;
}

export async function deletePost(boardType, postId) {
  await httpClient(`/api/community/${boardType}/posts/${postId}`, { method: 'DELETE' });
}

export async function updateComment(commentId, content) {
  await httpClient(`/api/community/comments/${commentId}`, { method: 'PUT', data: { content } });
}

export async function deleteComment(commentId) {
  await httpClient(`/api/community/comments/${commentId}`, { method: 'DELETE' });
}

export async function createComment(boardType, postId, content) {
  const response = await httpClient(
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/comments`,
    { method: 'POST', data: { content } },
  );
  return response.data;
}

export async function listComments(boardType, postId) {
  const response = await httpClient(
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}/comments`,
    { method: 'GET' },
  );
  return response.data;
}

export async function getPost(boardType, postId) {
  const response = await httpClient(
    `/api/community/${encodeURIComponent(boardType)}/posts/${encodeURIComponent(postId)}`,
    { method: 'GET' },
  );
  return response.data;
}

export async function listPosts(boardType, pageNo = 1, searchType = 'content', keyword = '') {
  const response = await httpClient(
    `/api/community/${encodeURIComponent(boardType)}/posts`,
    { method: 'GET', params: { pageNo, searchType, keyword } },
  );
  return response.data;
}
