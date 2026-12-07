import Link from 'next/link';
import './draft-action-icon.css';

const ACTION_PATHS = {
  save: 'M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v5h9V3M7 21v-8h10v8',
  edit: 'm15 5 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z',
  send: 'm22 2-7 20-4-9-9-4L22 2ZM22 2 11 13',
  resend: 'M3 4v6h6M3 10a9 9 0 1 1 1.8 7.5',
  add: 'M12 5v14M5 12h14',
  cancel: 'm6 6 12 12M18 6 6 18',
  revise: 'M12 19V5m-6 6 6-6 6 6',
};

export default function DraftActionIcon({ action, label, href, disabled, onClick }) {
  const isApproval = action === 'approve';
  const isPrimary = ['approve', 'send', 'resend', 'revise'].includes(action);
  const className = `gre-email-draft-action group relative inline-grid size-9 shrink-0 place-items-center rounded-lg
    focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gre-accent
    disabled:opacity-50 ${isPrimary
      ? 'bg-gre-selection text-gre-accent hover:bg-gre-accent hover:text-white'
      : 'text-gre-muted hover:bg-gre-canvas hover:text-gre-text'}`;
  const content = (
    <>
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {isApproval ? (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="m8.5 12 2.5 2.5 4.5-5" />
          </>
        ) : (
          <path d={ACTION_PATHS[action]} />
        )}
      </svg>
      <span aria-hidden="true"
        className="pointer-events-none invisible absolute right-0 bottom-full z-10 mb-1
          whitespace-nowrap rounded bg-gre-text px-2 py-1 text-xs text-white
          group-hover:visible group-focus-visible:visible">
        {label}
      </span>
    </>
  );

  if (href) {
    return <Link href={href} data-action={action} className={className} aria-label={label}>{content}</Link>;
  }

  return (
    <button type="button" value={action} data-action={action} className={className}
      aria-label={label} disabled={disabled} onClick={onClick}>
      {content}
    </button>
  );
}
