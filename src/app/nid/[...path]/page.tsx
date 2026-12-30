import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { identifierLabel, normalizeNid } from "@/lib/doi";
import { ensureUniquePsiNids, findArticleByNid } from "@/lib/doi-db";
import { articleDownloadPath } from "@/lib/submission-utils";
import { absoluteUrl, buildArticleMetadata } from "@/lib/seo/scholar";

type Props = {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ download?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { path } = await params;
  const raw = decodeURIComponent(path.join("/"));
  const nid = normalizeNid(raw);
  try {
    await ensureUniquePsiNids(prisma);
    const article = await findArticleByNid(prisma, nid || raw);
    if (!article) {
      return {
        title: "NID not found | PSI Publications",
        robots: { index: false, follow: true },
      };
    }
    const meta = buildArticleMetadata({
      slug: article.slug,
      title: article.title,
      abstract: article.abstract,
      authors: article.authors,
      affiliations: article.affiliations,
      keywords: article.keywords,
      doi: article.doi,
      publishedAt: article.publishedAt,
      volume: article.volume,
      issue: article.issue,
      pages: article.pages,
      manuscriptUrl: article.manuscriptUrl,
      license: article.license,
      openAccess: article.openAccess,
      journal: article.journal,
    });
    const id = normalizeNid(article.doi || nid);
    const kind = identifierLabel(id).toLowerCase();
    return {
      ...meta,
      alternates: {
        ...meta.alternates,
        canonical: absoluteUrl(`/articles/${article.slug}`),
      },
      other: {
        ...(meta.other as Record<string, string | string[]>),
        "DC.identifier": `${kind}:${id}`,
      },
    };
  } catch (err) {
    console.error("[nid-metadata]", err);
    return { title: "NID | PSI Publications" };
  }
}

/**
 * Hosted PSI Identifier (NID) record.
 * /nid/psi/gces.2026.0001 → full article page (download stays a separate action)
 */
export default async function NidRecordPage({ params, searchParams }: Props) {
  const { path } = await params;
  const { download } = await searchParams;
  const raw = decodeURIComponent(path.join("/"));
  const nid = normalizeNid(raw);

  let article: Awaited<ReturnType<typeof findArticleByNid>> = null;
  try {
    await ensureUniquePsiNids(prisma);
    article = await findArticleByNid(prisma, nid || raw);
  } catch (err) {
    console.error("[nid-page]", err);
  }

  if (!article) {
    return <NidNotFound nid={nid || raw} />;
  }

  if (download === "1" && article.manuscriptUrl) {
    redirect(articleDownloadPath(article.slug));
  }

  redirect(`/articles/${article.slug}`);
}

function NidNotFound({ nid }: { nid: string }) {
  return (
    <div className="page-wrap max-w-xl text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700 ring-1 ring-rose-200">
        <svg
          viewBox="0 0 24 24"
          className="h-7 w-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5" />
          <circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-700">
        NID error
      </p>
      <h1 className="mt-2 font-[family-name:var(--font-display)] text-2xl text-[var(--ink)] sm:text-3xl">
        No article found for this NID
      </h1>
      <p className="mt-3 break-all font-mono text-sm text-[var(--muted)]">
        {nid || "(empty)"}
      </p>
      <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--muted)]">
        PSI issues free PSI Identifiers (NIDs) for published papers. This
        identifier is not linked to a live article in our catalogue. Check the
        spelling, or search by title or author.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/search" className="btn-primary">
          Search articles
        </Link>
        <Link href="/articles" className="btn-secondary">
          Browse articles
        </Link>
      </div>
    </div>
  );
}
