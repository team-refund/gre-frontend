import { ConceptCard } from '@/components/ui/ConceptLayout';

export default function EmailDraftCard({ title, children }) {
  return (
    <ConceptCard className="border-gre-accent/45!">
      <h2 className="-mx-6 -mt-6 mb-5 rounded-t-[14px] border-b border-gre-accent/20 bg-gre-accent/15
        px-6 py-3.5 text-lg font-bold text-gre-text">
        {title}
      </h2>
      {children}
    </ConceptCard>
  );
}
