import type { StatusTone } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';

export const PAGE_SIZE = 10;

export type ReportItem = Schemas['ReportResponseDto'];
export type ReportStatusFilter = ReportItem['status'];
export type ReportTargetType = ReportItem['targetType'];
export type ReportAction = Schemas['ResolveReportDto']['action'];

export type EnrichedReportItem = ReportItem & {
  reporterName: string;
  contentPreview: string;
  authorId?: string;
};

export const REPORT_FILTER_OPTIONS: ReadonlyArray<{
  label: string;
  status: ReportStatusFilter;
}> = [
  { label: 'Open', status: 'open' },
  { label: 'Dismissed', status: 'dismissed' },
  { label: 'Hidden', status: 'content_hidden' },
  { label: 'Deleted', status: 'content_deleted' },
];

const VALID_STATUSES = new Set<string>(
  REPORT_FILTER_OPTIONS.map((option) => option.status),
);

const dateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function parseReportsQuery(
  searchParams: Record<string, string | string[] | undefined>,
): { status: ReportStatusFilter; page: number } {
  const rawStatus = Array.isArray(searchParams.status)
    ? searchParams.status[0]
    : searchParams.status;
  const status: ReportStatusFilter =
    typeof rawStatus === 'string' && VALID_STATUSES.has(rawStatus)
      ? (rawStatus as ReportStatusFilter)
      : 'open';

  const rawPage = Array.isArray(searchParams.page)
    ? searchParams.page[0]
    : searchParams.page;
  let page = 1;
  if (typeof rawPage === 'string' && /^[1-9]\d*$/.test(rawPage)) {
    const parsed = Number(rawPage);
    if (Number.isSafeInteger(parsed)) {
      page = parsed;
    }
  }

  return { status, page };
}

export function reportsHref({
  status,
  page,
}: {
  status?: ReportStatusFilter;
  page?: number;
}): string {
  const query = new URLSearchParams();
  if (status && status !== 'open') {
    query.set('status', status);
  }
  if (page && page > 1) {
    query.set('page', String(page));
  }
  const qs = query.toString();
  return qs ? `/admin/reports?${qs}` : '/admin/reports';
}

export function formatReportDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function reportTargetLabel(targetType: ReportTargetType): string {
  switch (targetType) {
    case 'post':
      return 'post';
    case 'comment':
      return 'comment';
    case 'review':
      return 'review';
    case 'itinerary':
      return 'itinerary';
  }
}

export function reportTargetTitle(targetType: ReportTargetType): string {
  switch (targetType) {
    case 'post':
      return 'Post';
    case 'comment':
      return 'Comment';
    case 'review':
      return 'Review';
    case 'itinerary':
      return 'Itinerary';
  }
}

export function reportTargetHref(
  targetType: ReportTargetType,
  targetId: string,
): { href: string; label: string } | null {
  switch (targetType) {
    case 'post':
      return { href: `/blog/${targetId}`, label: 'View post' };
    case 'itinerary':
      return { href: `/explore/${targetId}`, label: 'View itinerary' };
    case 'comment':
    case 'review':
      return null;
  }
}

export function reportStatusMeta(status: ReportStatusFilter): {
  tone: StatusTone;
  label: string;
} {
  switch (status) {
    case 'open':
      return { tone: 'warning', label: 'Open' };
    case 'dismissed':
      return { tone: 'neutral', label: 'Dismissed' };
    case 'content_hidden':
      return { tone: 'info', label: 'Hidden' };
    case 'content_deleted':
      return { tone: 'danger', label: 'Deleted' };
  }
}

export function deleteDialogCopy(targetType: ReportTargetType): {
  title: string;
  message: string;
  confirmLabel: string;
} {
  const label = reportTargetLabel(targetType);
  const extraPostNote =
    targetType === 'post'
      ? ' Its comments, likes, and images will also be removed.'
      : '';
  return {
    title: `Delete ${label}?`,
    message: `This ${label} will be permanently deleted, and all open reports about it will be closed.${extraPostNote} This cannot be undone.`,
    confirmLabel: `Delete ${label}`,
  };
}
