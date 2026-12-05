import { useId, useState } from 'react';

import { ConceptCard } from '@/components/ui/ConceptLayout';

export default function EmailDraftCard({ title, headerAction, children, collapsible = false }) {
  const bodyId = useId();
  const [isExpanded, setExpanded] = useState(false);
  const isCollapsed = collapsible && !isExpanded;

  return (
    <ConceptCard className="border-gre-accent/45!">
      <div className={`relative -mx-6 -mt-6 flex flex-wrap items-center gap-x-2 gap-y-1
        rounded-t-[14px] border-b bg-gre-accent/15
        ${isCollapsed ? 'rounded-b-[14px] border-transparent' : 'border-gre-accent/20'}
        ${collapsible ? '' : 'mb-5 px-6 py-3.5'}`}>
        <h2 className={`text-lg font-bold text-gre-text ${collapsible ? 'w-full' : ''}`}>
          {collapsible ? (
            <button type="button" aria-expanded={isExpanded} aria-controls={bodyId}
              onClick={() => setExpanded((expanded) => !expanded)}
              className="flex w-full items-center justify-between gap-3 rounded-t-[14px]
                px-6 py-3.5 text-left hover:text-gre-accent focus-visible:outline-2
                focus-visible:outline-gre-accent">
              {title}
              <span aria-hidden="true" className={`size-2 shrink-0 border-r border-b border-current
                text-gre-muted motion-safe:transition-transform
                ${isExpanded ? '-rotate-135' : 'rotate-45'}`} />
            </button>
          ) : title}
        </h2>
        {headerAction}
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
