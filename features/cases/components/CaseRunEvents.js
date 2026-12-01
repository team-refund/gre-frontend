'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CaseRunEvents({ runId }) {
  const router = useRouter();
  const [isDisconnected, setIsDisconnected] = useState(false);

  useEffect(() => {
    const source = new EventSource(`/api/orchestrator-runs/${encodeURIComponent(runId)}/events`);
    source.onopen = () => setIsDisconnected(false);
    source.onerror = () => setIsDisconnected(true);
    source.addEventListener('run-updated', (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (String(payload.runId) !== String(runId)) return;
        if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(payload.status)) {
          source.close();
        }
        setIsDisconnected(false);
        router.refresh();
      } catch {
        setIsDisconnected(true);
      }
    });
    return () => source.close();
  }, [runId, router]);

  return isDisconnected ? (
    <p role="status" className="text-gre-muted">
      실시간 연결을 확인하고 있어요. 연결이 복구되면 상태를 다시 조회합니다.
    </p>
  ) : null;
}
