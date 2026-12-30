import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import {
  DEFAULT_NID_PREFIX,
  LEGACY_NID_PREFIX,
  formatNid,
  journalDoiCode,
  nidLookupAliases,
  normalizeDoi,
  serialFromNid,
  toPsiNid,
  type DoiSettingsRow,
} from "@/lib/doi";
import { resolvePublishedPdfUrl } from "@/lib/submission-utils";

type JournalLike = {
  id: string;
  doiPrefix?: string | null;
  shortTitle: string;
};

type DbClient = Prisma.TransactionClient | typeof prisma;

const PSI_NID_NOTES =
  "Free PSI NIDs use the unique psi/ prefix so they cannot collide with Nahda Publications identifiers.";

/** Move house NIDs off the shared nid/ namespace onto psi/. */
export async function ensureUniquePsiNids(db: DbClient = prisma) {
  const settings = await db.doiSettings.findUnique({ where: { id: "default" } });
  if (
    settings &&
    (settings.prefix === LEGACY_NID_PREFIX || settings.prefix === "10.58000")
  ) {
    await db.doiSettings.update({
      where: { id: "default" },
      data: {
        prefix: DEFAULT_NID_PREFIX,
        notes: PSI_NID_NOTES,
        label:
          settings.label === "PSI DOI" || settings.label.includes("DOI")
            ? "PSI Identifier (NID)"
            : settings.label,
      },
    });
  }

  const legacyArticles = await db.publishedArticle.findMany({
    where: { doi: { startsWith: `${LEGACY_NID_PREFIX}/` } },
    select: { id: true, doi: true },
  });
  for (const article of legacyArticles) {
    if (!article.doi) continue;
    const next = toPsiNid(article.doi);
    if (!next || next === article.doi) continue;
    const clash = await db.publishedArticle.findFirst({
      where: {
        id: { not: article.id },
        doi: { equals: next, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (clash) continue;
    await db.publishedArticle.update({
      where: { id: article.id },
      data: { doi: next },
    });
  }

  const journals = await db.journal.findMany({
    where: {
      OR: [
        { doiPrefix: { startsWith: "10.58000/" } },
        { doiPrefix: { startsWith: `${LEGACY_NID_PREFIX}/` } },
      ],
    },
    select: { id: true, doiPrefix: true, shortTitle: true },
  });
  for (const journal of journals) {
    const code = journalDoiCode(journal);
    await db.journal.update({
      where: { id: journal.id },
      data: { doiPrefix: `${DEFAULT_NID_PREFIX}/${code}` },
    });
  }
}

/** Load (or create) NID settings. */
export async function getDoiSettings(
  db: DbClient = prisma,
): Promise<DoiSettingsRow> {
  await ensureUniquePsiNids(db);
  const existing = await db.doiSettings.findUnique({ where: { id: "default" } });
  if (existing) {
    if (
      existing.prefix === "10.58000" ||
      existing.prefix === LEGACY_NID_PREFIX
    ) {
      return db.doiSettings.update({
        where: { id: "default" },
        data: {
          prefix: DEFAULT_NID_PREFIX,
          notes: PSI_NID_NOTES,
          label:
            existing.label === "PSI DOI" || existing.label.includes("DOI")
              ? "PSI Identifier (NID)"
              : existing.label,
        },
      });
    }
    return existing;
  }
  return db.doiSettings.create({
    data: {
      id: "default",
      prefix: DEFAULT_NID_PREFIX,
      label: "PSI Identifier (NID)",
      publisherName: "PSI Publications",
      notes: PSI_NID_NOTES,
    },
  });
}

export async function getDoiPrefix(db: DbClient = prisma): Promise<string> {
  const settings = await getDoiSettings(db);
  const prefix = settings.prefix.trim().replace(/\/+$/, "").toLowerCase();
  return prefix || DEFAULT_NID_PREFIX;
}

/** Next free NID for a journal in the given publication year. */
export async function allocateNextAtlasDoi(
  db: DbClient,
  journal: JournalLike,
  year = new Date().getFullYear(),
): Promise<string> {
  const prefix = await getDoiPrefix(db);
  const code = journalDoiCode(journal);

  const existing = await db.publishedArticle.findMany({
    where: {
      journalId: journal.id,
      OR: [
        { doi: { startsWith: `${prefix}/${code}.${year}.` } },
        { doi: { startsWith: `${LEGACY_NID_PREFIX}/${code}.${year}.` } },
      ],
    },
    select: { doi: true },
  });

  let maxSerial = 0;
  for (const row of existing) {
    if (!row.doi) continue;
    maxSerial = Math.max(
      maxSerial,
      serialFromNid(row.doi, code, year, prefix),
      serialFromNid(row.doi, code, year, LEGACY_NID_PREFIX),
    );
  }

  return formatNid(code, year, maxSerial + 1, prefix);
}

export const allocateNextNid = allocateNextAtlasDoi;

/** Resolve an NID/DOI string to a published article, if any. */
export async function findArticleByDoi(db: DbClient, rawDoi: string) {
  const doi = normalizeDoi(rawDoi);
  if (!doi) return null;

  const select = {
    id: true,
    slug: true,
    title: true,
    doi: true,
    manuscriptUrl: true,
    authors: true,
    affiliations: true,
    keywords: true,
    abstract: true,
    articleType: true,
    publishedAt: true,
    volume: true,
    issue: true,
    pages: true,
    views: true,
    downloads: true,
    citations: true,
    openAccess: true,
    license: true,
    submission: { select: { manuscriptUrl: true } },
    journal: {
      select: {
        title: true,
        shortTitle: true,
        slug: true,
        issn: true,
        eIssn: true,
      },
    },
  } as const;

  const aliases = nidLookupAliases(doi);
  const exact = await db.publishedArticle.findFirst({
    where: {
      isActive: true,
      deletedAt: null,
      OR: [
        ...aliases.map((alias) => ({
          doi: { equals: alias, mode: "insensitive" as const },
        })),
        { doi: { equals: rawDoi.trim(), mode: "insensitive" } },
      ],
    },
    select,
  });
  if (exact) {
    return {
      ...exact,
      manuscriptUrl: resolvePublishedPdfUrl(
        exact.manuscriptUrl,
        exact.submission?.manuscriptUrl,
      ),
    };
  }

  const candidates = await db.publishedArticle.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      doi: { not: null },
    },
    select,
    take: 500,
  });

  const aliasSet = new Set(aliases);
  const match =
    candidates.find(
      (row) => row.doi && aliasSet.has(normalizeDoi(row.doi)),
    ) ?? null;
  if (!match) return null;
  return {
    ...match,
    manuscriptUrl: resolvePublishedPdfUrl(
      match.manuscriptUrl,
      match.submission?.manuscriptUrl,
    ),
  };
}

export const findArticleByNid = findArticleByDoi;

/** Assign free NIDs to published articles that do not have one yet. */
export async function backfillMissingDois(db: DbClient) {
  const missing = await db.publishedArticle.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      OR: [{ doi: null }, { doi: "" }],
    },
    include: { journal: true },
    orderBy: { publishedAt: "asc" },
  });

  let updated = 0;
  for (const article of missing) {
    const year = article.publishedAt.getFullYear();
    const doi = await allocateNextNid(db, article.journal, year);
    await db.publishedArticle.update({
      where: { id: article.id },
      data: { doi },
    });
    updated += 1;
  }

  return updated;
}

export const backfillMissingNids = backfillMissingDois;

/** True if another live article already uses this NID. */
export async function isDoiTaken(
  db: DbClient,
  rawDoi: string,
  excludeArticleId?: string,
): Promise<boolean> {
  const doi = normalizeDoi(rawDoi);
  if (!doi) return false;
  const aliases = nidLookupAliases(doi);
  const clash = await db.publishedArticle.findFirst({
    where: {
      deletedAt: null,
      id: excludeArticleId ? { not: excludeArticleId } : undefined,
      OR: [
        ...aliases.map((alias) => ({
          doi: { equals: alias, mode: "insensitive" as const },
        })),
        { doi: { equals: rawDoi.trim(), mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });
  return Boolean(clash);
}

export const isNidTaken = isDoiTaken;
