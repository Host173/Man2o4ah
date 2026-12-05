import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/status-badge';
import { ReportActions } from './report-actions';
import {
  formatReportDate,
  reportStatusMeta,
  reportTargetHref,
  reportTargetTitle,
  type EnrichedReportItem,
} from './reports';
import styles from './reports.module.css';

export function ReportCard({ report }: { report: EnrichedReportItem }) {
  const statusMeta = reportStatusMeta(report.status);
  const typeTitle = reportTargetTitle(report.targetType);
  const targetLink = reportTargetHref(report.targetType, report.targetId);

  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <div className={styles.badges}>
          <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
          <span className={styles.typeTag}>{typeTitle}</span>
        </div>
        <p className={`${styles.dateText} type-caption`}>
          Reported{' '}
          <time dateTime={report.createdAt}>
            {formatReportDate(report.createdAt)}
          </time>
        </p>
      </div>

      <div className={styles.previewBox}>
        <p className={`${styles.sectionLabel} type-label`}>Reported content</p>
        <p className={`${styles.previewText} type-body`}>
          {report.contentPreview}
        </p>
      </div>

      <dl className={styles.details}>
        <div className={styles.detailRow}>
          <dt className={`${styles.detailTerm} type-label`}>Reason</dt>
          <dd className={`${styles.detailValue} type-body-sm`}>
            {report.reason}
          </dd>
        </div>
        <div className={styles.detailRow}>
          <dt className={`${styles.detailTerm} type-label`}>Reported by</dt>
          <dd className={`${styles.detailValue} type-body-sm`}>
            {report.reporterName}
          </dd>
        </div>
      </dl>

      <div className={styles.cardFooter}>
        {targetLink ? (
          <Link
            href={targetLink.href}
            prefetch={false}
            className={`${styles.contentLink} type-body-sm`}
          >
            <span>{targetLink.label}</span>
            <Icon icon={ExternalLink} size={16} />
          </Link>
        ) : (
          <p className={`${styles.noLink} type-caption`}>
            Direct link unavailable for this content type.
          </p>
        )}

        {report.status === 'open' && (
          <ReportActions
            reportId={report._id}
            targetType={report.targetType}
            targetId={report.targetId}
            authorId={report.authorId}
          />
        )}
      </div>
    </article>
  );
}
