/** Grey shapes shown while a signed-in page is being fetched, so a tap answers at once. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto grid w-full max-w-3xl animate-pulse gap-4 motion-reduce:animate-none">
      <div className="h-32 rounded-3xl bg-soft" />
      <div className="h-16 rounded-2xl bg-soft" />
      <div className="h-16 rounded-2xl bg-soft" />
      <div className="h-16 rounded-2xl bg-soft" />
    </div>
  );
}
