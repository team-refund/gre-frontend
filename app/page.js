import { HOME_CONTENT_CLASS } from '@/features/home/homeLayout';
import HomeOverview from '@/features/home/components/HomeOverview';
import RefundCaseSummary from '@/features/home/components/RefundCaseSummary';
import RefundIntake from '@/features/home/components/RefundIntake';

export default function HomePage() {
  return (
    <main className="gre-home flex-1 text-gre-text">
      <div className="bg-[#f5f6fa] pt-14 pb-5 @4xl:pt-[84px]">
        <div className={HOME_CONTENT_CLASS}>
          <RefundIntake />
          <RefundCaseSummary />
        </div>
      </div>
      <HomeOverview />
    </main>
  );
}
