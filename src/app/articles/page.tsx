import { ArticleListingCard } from "@/components/article-listing-card";
import { ArticlesHubNav } from "@/components/articles-hub-nav";
import { prisma } from "@/lib/db";
import { ensureUniquePsiNids } from "@/lib/doi-db";
import { resolvePublishedPdfUrl } from "@/lib/submission-utils";
import { resolveArticleIssue } from "@/lib/issues";

export const dynamic = "force-dynamic";

type ArticleCard = {
  id: string;
  slug: string;
  title: string;
  authors: string[];
  abstract: string;
  articleType: string;
  openAccess: boolean;
  volume: string;
  issue: string;
  doi: string;
  publishedAt: string;
  journalTitle: string;
  journalSlug: string;
  views: number;
  downloads: number;
  keywords: string[];
  hasPdf: boolean;
};

async function getArticles(): Promise<ArticleCard[]> {
  try {
    await ensureUniquePsiNids(prisma);
    const rows = await prisma.publishedArticle.findMany({
      where: { isActive: true, deletedAt: null },
      include: {
        journal: true,
        submission: { select: { manuscriptUrl: true } },
      },
      orderBy: { publishedAt: "desc" },
    });
    return rows.map((a) => {
      const numbered = resolveArticleIssue({
        volume: a.volume,
        issue: a.issue,
        publishedAt: a.publishedAt,
        frequency: a.journal.frequency,
        foundedYear: a.journal.foundedYear,
      });
      return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      authors: a.authors,
      abstract: a.abstract,
      articleType: a.articleType,
      openAccess: a.openAccess,
      volume: numbered.volume,
      issue: numbered.issue,
      doi: a.doi ?? "Pending",
      publishedAt: a.publishedAt.toISOString().slice(0, 10),
      journalTitle: a.journal.title,
      journalSlug: a.journal.slug,
      views: a.views,
      downloads: a.downloads,
      keywords: a.keywords,
      hasPdf: Boolean(
        resolvePublishedPdfUrl(a.manuscriptUrl, a.submission?.manuscriptUrl),
      ),
    };
    });
  } catch {
    return [];
  }
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ access?: string }>;
}) {
  const { access } = await searchParams;
  const all = await getArticles();
  const list = access === "oa" ? all.filter((a) => a.openAccess) : all;

  return (
    <div className="psi-house relative min-h-screen bg-white">
      <div className="relative page-wrap">
        <div className="max-w-2xl">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">
            PSI journals
          </p>
          <h1 className="page-title mt-1">Articles</h1>
        </div>
        <ArticlesHubNav active={access === "oa" ? "oa" : "all"} />

        <div className="mt-8 w-full min-w-0 space-y-4">
          {list.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-sm text-[var(--muted)] ring-1 ring-[var(--line)]">
              No articles published yet.
            </p>
          )}
          {list.map((article) => (
            <ArticleListingCard
              key={article.id}
              article={{
                slug: article.slug,
                title: article.title,
                authors: article.authors,
                abstract: article.abstract,
                articleType: article.articleType,
                openAccess: article.openAccess,
                doi: article.doi,
                publishedAt: article.publishedAt,
                journalTitle: article.journalTitle,
                journalSlug: article.journalSlug,
                volume: article.volume,
                issue: article.issue,
                views: article.views,
                downloads: article.downloads,
                keywords: article.keywords,
                hasPdf: article.hasPdf,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
