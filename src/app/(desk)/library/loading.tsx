export default function Loading() {
  return (
    <div role="status" aria-label="Opening the library" className="mx-auto grid max-w-3xl gap-4">
      <div className="ghost h-9 w-40" />
      <div className="ghost h-36 w-full" />
      <div className="ghost h-16 w-full" />
      <div className="ghost h-16 w-full" />
    </div>
  );
}
