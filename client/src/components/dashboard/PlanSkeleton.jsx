import Skeleton from '../ui/Skeleton';
import { cardCls } from '../ui/styles';

const Rows = ({ count, height }) => Array.from({ length: count }, (_, i) => (
  <div key={i} className="flex items-center gap-3 mb-4">
    <Skeleton className="h-6 w-6 rounded-full" />
    <Skeleton className={`${height} grow`} />
  </div>
));

// Stands in for the plan while it loads, at about the size it will have, so the page under it does
// not jump.
export default function PlanSkeleton() {
  return (
    <div className={`${cardCls} px-4 sm:px-6 pt-5 pb-6`} aria-hidden="true">
      <div className="flex justify-between"><Skeleton className="h-6 w-44" /><Skeleton className="h-5 w-24" /></div>
      <Skeleton className="h-1.5 w-full mt-3" />
      <Skeleton className="h-5 w-36 mt-7 mb-4" />
      <Rows count={2} height="h-10" />
      <Skeleton className="h-5 w-24 mt-8 mb-4" />
      <Rows count={5} height="h-7" />
    </div>
  );
}
