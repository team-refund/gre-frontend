const PAGE_TITLES = {
  '/cases': '내 사건',
  '/cases/register': '사건 등록',
  '/cases/detail': '사건 상세',
  '/cases/detail/email-draft': '이메일 초안',
  '/cases/detail/evidence': '증빙 및 정책',
  '/cases/detail/timeline': '이메일 기록',
  '/community': '커뮤니티 / 전체',
  '/community/free-posts': '커뮤니티 / 자유 게시판',
  '/community/question-posts': '커뮤니티 / 질문 게시판',
  '/community/dispute-posts': '커뮤니티 / 피해사례',
  '/community/create-post': '커뮤니티 / 글쓰기',
  '/me': '마이페이지',
  '/me/gmail-connections': 'Gmail 연결',
};

export default function TopBar({
  pathname, isHome, isMenuOpen,
}) {
  const title = PAGE_TITLES[pathname] ??
    (pathname?.startsWith('/community/') ? '커뮤니티 / 게시글 상세' : 'GRE');

  return (
    <header
      className="sticky top-0 z-20 flex h-[54px] shrink-0 items-center justify-between gap-4
        bg-white px-2 @sm:px-4 @4xl:px-12"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden="true" className={`shrink-0 motion-safe:transition-[width]
          motion-safe:duration-220 motion-safe:ease-out ${isMenuOpen ? 'hidden' : 'w-10 @sm:w-8 @4xl:hidden'}`} />
        <span className="truncate text-[13px] text-gre-accent">
          GRE / {isHome ? '홈' : title}
        </span>
      </div>
    </header>
  );
}
