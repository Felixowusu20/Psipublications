import Link from "next/link";
import { ArticleMetrics } from "@/components/article-metrics";
import { nidPath, normalizeDoi } from "@/lib/doi";
import { authorDisplayName } from "@/lib/orcid";
import { articleDownloadPath } from "@/lib/submission-utils";
import { htmlToPlainText } from "@/lib/import-manuscript";

export type ArticleCardData = {
  slug: string;
  title: string;
  authors: string[];
  abstract?: string;
  articleType: string;
  openAccess: boolean;
  doi?: string | null;
  publishedAt: string;
  journalTitle: string;
  journalSlug: string;
  volume?: string;
  issue?: string;
  views?: number;
  downloads?: number;
  keywords?: string[];
  hasPdf?: boolean;
};

type Props = {
  article: ArticleCardData;
  /** Show abstract preview */
  showAbstract?: boolean;
  /** Compact layout for homepage / sidebars */
  compact?: boolean;
  /** AOS delay in ms */
  aosDelay?: number;
};

function typeLabel(articleType: string) {
  return (articleType || "Article").replace(/\s+Article$/i, "").trim() || "Article";
}

/** PSI listing card: left wine rail, Nature-style title, unique psi/ NID. */
export function ArticleListingCard({
  article,
  showAbstract = true,
  compact = false,
  aosDelay = 0,
}: Props) {
  const doi =
    article.doi && article.doi !== "Pending" ? normalizeDoi(article.doi) : null;
  const href = `/articles/${article.slug}`;
  const issueBits = [
    article.volume && article.volume !== "—" ? `Vol. ${article.volume}` : null,
    article.issue ? `Issue ${article.issue}` : null,
  ].filter(Boolean);

  return (
    <article
      className="article-listing-card group relative flex h-full w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-[var(--line)] bg-white transition hover:border-[var(--accent)]/35"
      data-aos="fade-up"
      data-aos-delay={aosDelay || undefined}
      data-aos-duration="900"
    >
      <span
        className="w-1.5 shrink-0 bg-[var(--accent)]"
        aria-hidden
      />

      <div className={`flex min-w-0 flex-1 flex-col ${compact ? "p-4" : "p-5 sm:p-6"}`}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs">
          <Link
            href={`/journals/${article.journalSlug}`}
            className="min-w-0 truncate font-semibold uppercase tracking-[0.12em] text-[var(--accent)] hover:underline"
          >
            {article.journalTitle}
          </Link>
          <span className="text-[var(--muted)]" aria-hidden>
            ·
          </span>
          <span className="font-medium text-[var(--ink)]/75">
            {typeLabel(article.articleType)}
          </span>
          {article.openAccess ? (
            <span className="rounded-full border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--accent)]">
              Open access
            </span>
          ) : null}
          {issueBits.length > 0 ? (
            <span className="text-[var(--muted)]">{issueBits.join(" · ")}</span>
          ) : null}
          <span className="ml-auto shrink-0 text-[var(--muted)]">
            {article.publishedAt}
          </span>
        </div>

        <Link href={href} className="mt-3 block min-w-0">
          <h3 className="break-words text-pretty font-[family-name:var(--font-display)] text-[1.15rem] font-bold leading-snug text-[var(--ink)] underline decoration-[var(--ink)]/25 decoration-1 underline-offset-[0.18em] transition group-hover:text-[var(--accent)] group-hover:decoration-[var(--accent)]/50 sm:text-[1.3rem]">
            {article.title}
          </h3>
        </Link>

        <p className="article-listing-authors mt-2 break-words text-[13px] font-semibold leading-relaxed text-[#1a4f8b] sm:text-sm">
          {article.authors.slice(0, 4).map(authorDisplayName).join(", ")}
          {article.authors.length > 4 ? " et al." : ""}
        </p>

        {showAbstract ? (
          <p className="mt-3 break-words text-[15px] leading-relaxed text-[var(--ink)]/85 line-clamp-3">
            {htmlToPlainText(article.abstract ?? "").trim() || "\u00a0"}
          </p>
        ) : null}

        {article.keywords && article.keywords.length > 0 ? (
          <p className="mt-3 break-words text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
            {article.keywords.slice(0, 5).join(" · ")}
            {article.keywords.length > 5 ? "…" : ""}
          </p>
        ) : null}

        <div className="mt-4 flex min-w-0 flex-col gap-3 border-t border-[var(--line)] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[var(--muted)] sm:text-[13px]">
            {doi ? (
              <Link
                href={nidPath(doi)}
                className="inline-flex max-w-full items-center rounded-md bg-[var(--surface)] px-2 py-1 font-mono text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                title="Open the PSI Identifier record"
              >
                <span className="mr-1.5 font-sans text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
                  NID
                </span>
                <span className="truncate">{doi}</span>
              </Link>
            ) : (
              <span>NID pending</span>
            )}
            {typeof article.views === "number" &&
            typeof article.downloads === "number" ? (
              <ArticleMetrics
                views={article.views}
                downloads={article.downloads}
                className="text-[13px]"
              />
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {article.hasPdf ? (
              <a
                href={articleDownloadPath(article.slug)}
                className="text-sm font-semibold text-[var(--ink)] hover:text-[var(--accent)]"
              >
                Download PDF
              </a>
            ) : null}
            <Link
              href={href}
              className="inline-flex items-center rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#5a1830]"
            >
              Read article
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
