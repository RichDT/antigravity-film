export default function Loading() {
  return (
    <div className="min-h-screen bg-background animate-pulse">
      <div className="pt-8 md:pt-10 pb-10 px-6 md:px-10 border-b border-dashed border-border">
        <div className="max-w-6xl mx-auto">
          <div className="h-4 w-16 bg-muted rounded mb-6" />
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:gap-12">
            <div className="flex-1 flex flex-col sm:flex-row items-center sm:items-start gap-6">
              <div className="w-24 h-28 md:w-28 md:h-32 clip-hexagon bg-muted shrink-0" />
              <div className="flex-1 space-y-3 pt-2 w-full">
                <div className="h-14 w-3/4 bg-muted rounded" />
                <div className="h-4 w-1/2 bg-muted/60 rounded" />
                <div className="flex gap-2 pt-2">{[0, 1, 2].map(i => <div key={i} className="h-16 w-32 bg-muted/60 rounded-[10px]" />)}</div>
              </div>
            </div>
            <div className="h-40 w-full lg:w-[28rem] xl:w-[30rem] bg-muted/60 rounded-[16px]" />
          </div>
        </div>
      </div>
      <div className="px-6 md:px-10 py-12 max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-64 bg-muted/40 rounded-[14px]" />
        ))}
      </div>
    </div>
  );
}
