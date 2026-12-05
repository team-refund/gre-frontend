'use client';

import { useEffect, useRef } from 'react';

export default function CaseReviewFocus({ activeOnEntry, children }) {
  const regionRef = useRef(null);
  const hasCheckedEntry = useRef(false);

  useEffect(() => {
    if (hasCheckedEntry.current) return;
    hasCheckedEntry.current = true;
    if (!activeOnEntry) return;
    regionRef.current?.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    regionRef.current?.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'instant' : 'smooth' });
  }, [activeOnEntry]);

  return (
    <section ref={regionRef} tabIndex={-1} aria-labelledby="case-ai-review-heading"
      className="mt-6 border-t border-gre-border pt-5 focus-visible:outline-2 focus-visible:outline-gre-accent">
      {children}
    </section>
  );
}
