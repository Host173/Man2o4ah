import 'server-only';
import { withQuery } from '@/lib/api/query';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import {
  PAGE_SIZE,
  reportTargetLabel,
  type EnrichedReportItem,
  type ReportItem,
  type ReportStatusFilter,
} from '@/components/admin/reports';

const MAX_PREVIEW_CHARS = 240;
const ACCOUNT_PAGE_LIMIT = 50;

function excerpt(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_PREVIEW_CHARS) return trimmed;
  return `${trimmed.slice(0, MAX_PREVIEW_CHARS - 1).trimEnd()}…`;
}

async function loadReporterNames(
  reporterIds: readonly string[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const needed = new Set(reporterIds);
  if (needed.size === 0) return names;

  let page = 1;
  let totalPages = 1;

  try {
    do {
      const res = await serverFetch<
        Schemas['PaginatedAdminAccountsResponseDto']
      >(withQuery('/admin/accounts', { page, limit: ACCOUNT_PAGE_LIMIT }));
      for (const account of res.items) {
        if (needed.has(account.id)) {
          names.set(account.id, account.name);
          needed.delete(account.id);
        }
      }
      if (needed.size === 0 || res.items.length === 0) break;
      totalPages = res.totalPages;
      page += 1;
    } while (page <= totalPages);
  } catch {
    // Non-fatal: fall back to reporterId when account names cannot be resolved.
  }

  return names;
}

async function resolveTargetPreview(
  report: ReportItem,
): Promise<{ contentPreview: string; authorId?: string }> {
  const label = reportTargetLabel(report.targetType);

  try {
    if (report.targetType === 'post') {
      const post = await serverFetch<Schemas['PostResponseDto']>(
        `/posts/${encodeURIComponent(report.targetId)}`,
      );
      const bodyPart = post.body ? excerpt(post.body) : '';
      return {
        contentPreview: bodyPart ? `${post.title}\n${bodyPart}` : post.title,
        authorId: post.authorId,
      };
    }

    if (report.targetType === 'itinerary') {
      const itinerary = await serverFetch<Schemas['ItineraryResponseDto']>(
        `/itineraries/public/${encodeURIComponent(report.targetId)}`,
      );
      return {
        contentPreview: itinerary.title,
        authorId: itinerary.ownerId,
      };
    }
  } catch {
    return {
      contentPreview: `Content preview unavailable (${label})`,
    };
  }

  return {
    contentPreview: `Preview unavailable for ${label} (${report.targetId})`,
  };
}

export async function loadReports({
  status,
  page,
}: {
  status: ReportStatusFilter;
  page: number;
}): Promise<{
  items: EnrichedReportItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}> {
  const response = await serverFetch<Schemas['PaginatedReportsResponseDto']>(
    withQuery('/admin/reports', { status, page, limit: PAGE_SIZE }),
  );

  const uniqueReporterIds = Array.from(
    new Set(response.items.map((item) => item.reporterId)),
  );
  const [reporterNames, previews] = await Promise.all([
    loadReporterNames(uniqueReporterIds),
    Promise.all(response.items.map((item) => resolveTargetPreview(item))),
  ]);

  const items: EnrichedReportItem[] = response.items.map((item, idx) => ({
    ...item,
    reporterName: reporterNames.get(item.reporterId) ?? item.reporterId,
    contentPreview: previews[idx].contentPreview,
    authorId: previews[idx].authorId,
  }));

  return {
    items,
    page: response.page,
    limit: response.limit,
    total: response.total,
    totalPages: response.totalPages,
  };
}
