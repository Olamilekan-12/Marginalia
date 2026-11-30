export default function Loading() {
  return (
    <div role="status" aria-label="Opening conversation" className="grid gap-4">
      <div className="ghost h-9 w-2/3" />
      <div className="ghost h-3.5 w-28" />
      <div className="mt-8 ghost h-7 w-3/4" />
      <div className="ghost h-4 w-full" />
      <div className="ghost h-4 w-full" />
      <div className="ghost h-4 w-5/6" />
    </div>
  );
}
