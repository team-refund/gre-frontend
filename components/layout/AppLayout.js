'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import MainMenu from './MainMenu';
import TopBar from './TopBar';

const MENU_ID = 'main-menu';

export default function AppLayout({ children }) {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const gridColumns = isMenuOpen
    ? 'grid-cols-[min(232px,65vw)_minmax(0,1fr)]'
    : 'grid-cols-[0px_minmax(0,1fr)]';

  function handleToggleMenu() {
    setIsMenuOpen((isOpen) => !isOpen);
  }

  return (
    <div
      className={`relative grid min-h-dvh motion-safe:transition-[grid-template-columns]
        motion-safe:duration-220 motion-safe:ease-out ${gridColumns}`}
    >
      <button
        type="button"
        onClick={handleToggleMenu}
        aria-controls={MENU_ID}
        aria-expanded={isMenuOpen}
        aria-label={isMenuOpen ? '메인 메뉴 닫기' : '메인 메뉴 열기'}
        className={`fixed top-[7px] z-30 grid size-10 cursor-pointer place-items-center
          rounded-lg text-gre-text hover:bg-gre-selection focus-visible:outline-2
          focus-visible:outline-gre-accent motion-safe:transition-[left]
          motion-safe:duration-220 motion-safe:ease-out ${
            isMenuOpen ? 'left-[calc(min(232px,65vw)-48px)]' : 'left-2'
          }`}
      >
        <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <div className="min-w-0" inert={!isMenuOpen}>
        <div className={`fixed inset-y-0 left-0 overflow-hidden bg-white
          motion-safe:transition-[width] motion-safe:duration-220 motion-safe:ease-out
          ${isMenuOpen ? 'w-[min(232px,65vw)]' : 'w-0'}`}>
          <MainMenu
            id={MENU_ID}
            pathname={pathname}
          />
        </div>
      </div>
      <div className="@container flex min-w-0 flex-col">
        <TopBar
          pathname={pathname}
          isHome={isHome}
          isMenuOpen={isMenuOpen}
        />
        {children}
      </div>
    </div>
  );
}
