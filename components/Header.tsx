export function Header({
  lastRefresh,
  nextRefresh,
}: {
  lastRefresh: Date | null;
  nextRefresh: Date | null;
}) {
  const fmt = (d: Date | null) =>
    d
      ? d.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "—";

  return (
    <header className="pb-5 mb-6 border-b border-[#e8e8e8]">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase font-semibold tracking-[0.12em] text-[#7a8199] mb-1">
            Job Search
          </p>
          <h1 className="text-lg md:text-xl font-medium tracking-tight text-[#0a102a]">
            Director, E-commerce &amp; Performance Marketing
          </h1>
          <p className="text-muted text-[12px] mt-0.5">
            Toronto, ON · Dual-scored (role + company) · Persistent history
          </p>
        </div>
        <div className="text-[12px] text-muted leading-relaxed shrink-0">
          <div>
            <span className="font-semibold text-fg">Last refresh:</span>{" "}
            {fmt(lastRefresh)}
          </div>
          <div className="hidden md:block">
            <span className="font-semibold text-fg">Next refresh:</span>{" "}
            {fmt(nextRefresh)}
          </div>
        </div>
      </div>
    </header>
  );
}
