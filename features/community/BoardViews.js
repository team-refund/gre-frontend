import BoardPostForm from './BoardPostForm';
import BoardPostDetail from './BoardPostDetail';
import BoardPostList from './BoardPostList';
export async function BoardList({ slug, searchParams }) {
  const params = await searchParams;
  return <BoardPostList slug={slug} pageNo={Number(params?.pageNo) || 1}
    searchType={params?.searchType ?? 'content'} keyword={params?.keyword ?? ''} />;
}
export async function BoardDetail({ slug, searchParams }) {
  const params = await searchParams;
  return <BoardPostDetail slug={slug} postId={params?.postId} pageNo={Number(params?.pageNo) || 1}
    searchType={params?.searchType ?? 'content'} keyword={params?.keyword ?? ''} />;
}
export async function BoardCompose({ searchParams }) {
  const params = await searchParams;
  const slug = params?.board ?? 'free-posts';
  return <BoardPostForm slug={slug} postId={params?.postId} />;
}
