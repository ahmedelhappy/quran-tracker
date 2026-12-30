// A grey block standing in for content on its way, at the size it will have.
export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div aria-hidden="true" className={`rounded-lg bg-sunken animate-pulse ${className}`} />;
}
