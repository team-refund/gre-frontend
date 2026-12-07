'use client';

import { useEffect, useState } from 'react';

const COUNT_DURATION_MS = 320;
const COUNT_FORMATTER = new Intl.NumberFormat('ko-KR');

export default function RefundCaseCount({ count }) {
  const [displayCount, setDisplayCount] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const startTime = performance.now();
    let frameId = requestAnimationFrame(updateCount);

    function updateCount(now) {
      if (reducedMotion.matches || count === 0) {
        setDisplayCount(count);
        return;
      }

      const progress = Math.min(1, (now - startTime) / COUNT_DURATION_MS);
      const easedProgress = 1 - (1 - progress) ** 3;
      setDisplayCount(Math.floor(count * easedProgress));

      if (progress < 1) frameId = requestAnimationFrame(updateCount);
    }

    return () => cancelAnimationFrame(frameId);
  }, [count]);

  return (
    <>
      <span aria-hidden="true">{COUNT_FORMATTER.format(displayCount)}</span>
      <span className="sr-only">{COUNT_FORMATTER.format(count)}</span>
    </>
  );
}
