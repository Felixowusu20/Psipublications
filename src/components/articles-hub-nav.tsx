import Link from "next/link";

type HubId = "all" | "oa" | "current" | "past";

const items: { id: HubId; href: string; label: string }[] = [
  { id: "all", href: "/articles", label: "All articles" },
  { id: "oa", href: "/articles?access=oa", label: "Open access" },
  { id: "current", href: "/articles/current-issues", label: "Current issues" },
  { id: "past", href: "/articles/past-issues", label: "Past issues" },
];

export function ArticlesHubNav({ active }: { active: HubId }) {
  return (
    <nav
      aria-label="Article collections"
      className="mt-7 border-b border-[var(--line)]"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item) => {
            const on = item.id === active;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={`relative shrink-0 px-2.5 py-2.5 text-[13px] font-semibold transition sm:px-3.5 sm:text-sm ${
                  on
                    ? "text-[var(--accent)]"
                    : "text-[var(--ink)]/75 hover:text-[var(--accent)]"
                }`}
              >
                {item.label}
                <span
                  className={`absolute inset-x-2 -bottom-px h-0.5 rounded-full ${
                    on ? "bg-[var(--accent)]" : "bg-transparent"
                  }`}
                  aria-hidden
                />
              </Link>
            );
          })}
        </div>
        <Link
          href="/search"
          className="mb-2 inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent)]/20 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] transition hover:border-[var(--accent)]/40 hover:bg-white sm:mb-1.5 sm:text-sm"
        >
          <SearchIcon />
          Search by NID
        </Link>
      </div>
    </nav>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-hidden
    >
      <circle cx="7" cy="7" r="4.25" />
      <path d="M10.2 10.2 13.5 13.5" />
    </svg>
  );
}
