import { useId, useState } from 'react';

import { ConceptCard } from '@/components/ui/ConceptLayout';

export default function EmailDraftCard({
  title, headerAction, children, collapsible = false, defaultExpanded = false, className = '',
}) {
  const bodyId = useId();
  const [isExpanded, setExpanded] = useState(defaultExpanded);
  const isCollapsed = collapsible && !isExpanded;
  const canToggleFromTitle = collapsible && !headerAction;
  const toggleLabel = `${title} ${isExpanded ? '접기' : '펼치기'}`;
  const chevron = (
    <span aria-hidden="true" className={`size-2 shrink-0 border-r border-b border-current
      text-gre-muted motion-safe:transition-transform
      ${isExpanded ? '-rotate-135' : 'rotate-45'}`} />
  );

  function toggleExpanded() {
    setExpanded((expanded) => !expanded);
  }

  return (
    <ConceptCard className={`border-gre-accent/45! ${className}`}>
      <div className={`relative -mx-6 -mt-6 flex flex-wrap items-center gap-x-2 gap-y-1
        rounded-t-[14px] border-b bg-gre-accent/15
        ${isCollapsed ? 'rounded-b-[14px] border-transparent' : 'border-gre-accent/20'}
        ${canToggleFromTitle ? '' : 'px-6 py-3.5'} ${collapsible ? '' : 'mb-5'}`}>
        <h2 className={`text-lg font-bold text-gre-text ${canToggleFromTitle ? 'w-full' : ''}`}>
          {canToggleFromTitle ? (
            <button type="button" aria-expanded={isExpanded} aria-controls={bodyId}
              onClick={toggleExpanded}
              className="flex w-full items-center justify-between gap-3 rounded-t-[14px]
                px-6 py-3.5 text-left hover:text-gre-accent focus-visible:outline-2
                focus-visible:outline-gre-accent">
              {title}
              {chevron}
            </button>
          ) : title}
        </h2>
        {headerAction}
        {collapsible && !canToggleFromTitle && (
          <button type="button" aria-label={toggleLabel}
            aria-expanded={isExpanded} aria-controls={bodyId} onClick={toggleExpanded}
            className="-my-1.5 -mr-3 ml-auto grid size-8 shrink-0 place-items-center rounded-md
              hover:bg-gre-accent/10 focus-visible:outline-2 focus-visible:outline-gre-accent">
            {chevron}
          </button>
        )}
      </div>
      {collapsible ? (
        <div id={bodyId} aria-hidden={isCollapsed} inert={isCollapsed}
          className={`-mb-6 grid transition-[grid-template-rows] duration-[160ms] ease-out
            motion-reduce:transition-none ${isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden">
            <div className="pt-5 pb-6">{children}</div>
          </div>
        </div>
      ) : children}
    </ConceptCard>
  );
}
