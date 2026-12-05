import Link from 'next/link';

export function ConceptPage({ title, description, action, backLink, navigation, community = false, compact = false, contentWidth, children }) {
  return (
    <main className={`${community ? 'gre-page gre-community' : 'gre-page'} ${compact ? 'pt-6 @4xl:pt-6' : ''}`}>
      <div className={`gre-page-content ${contentWidth ?? (community ? 'max-w-[1200px]' : '')}`}>
        {navigation && <div className={compact ? 'mb-2' : 'mb-4'}>{navigation}</div>}
        {backLink && <div className="mb-5">{backLink}</div>}
        <div className={`gre-page-header ${compact ? 'mb-4 gap-3' : ''}`}>
          <div>
            <h1 className={compact ? 'text-2xl font-bold tracking-tight' : 'gre-page-title'}>{title}</h1>
            {description && <p className="mt-2 text-sm text-gre-muted">{description}</p>}
          </div>
          {action}
        </div>
        {children}
      </div>
    </main>
  );
}

export function ConceptCard({ title, action, children, className = '', collapsible = false }) {
  if (collapsible) {
    return (
      <details open className={`gre-card group ${className}`}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm focus-visible:outline-2 focus-visible:outline-gre-accent [&::-webkit-details-marker]:hidden">
          <h2 className="gre-section-title">{title}</h2>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"
            className="size-6 shrink-0 origin-center text-gre-muted group-open:rotate-180">
            <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </summary>
        <div className="mt-4">{children}</div>
      </details>
    );
  }

  return (
    <section className={`gre-card ${className}`}>
      {title && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="gre-section-title">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ConceptLink({ href, children, primary = false, scroll }) {
  return (
    <Link className={primary ? 'gre-button gre-button-primary' : 'gre-button'} href={href} scroll={scroll}>
      {children}
    </Link>
  );
}

export function ConceptBadge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600',
    accent: 'bg-gre-selection text-gre-accent',
    success: 'bg-emerald-50 text-emerald-800',
    approval: 'bg-amber-50 text-amber-800',
    danger: 'bg-red-50 text-red-700',
  };

  return <span className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${tones[tone]}`}>
    {children}
  </span>;
}
