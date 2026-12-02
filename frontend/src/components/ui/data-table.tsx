import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Icon } from './icon';
import { Skeleton } from './skeleton';
import styles from './data-table.module.css';

export type SortDirection = 'asc' | 'desc';

export type DataTableColumn<T> = {
  key: string;
  header: string;
  /** Right-aligned, tabular figures. */
  numeric?: boolean;
  /** Header becomes a sort button when the table has `onSortChange`. */
  sortable?: boolean;
  /** Cell content; defaults to `row[key]`. */
  render?: (row: T) => ReactNode;
};

export type DataTableProps<T> = {
  /** Table caption; visually hidden by default, also names the scroll region. */
  caption: string;
  showCaption?: boolean;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Current sort, controlled by the caller. The table never reorders rows. */
  sort?: { key: string; direction: SortDirection };
  onSortChange?: (key: string) => void;
  loading?: boolean;
  /** Shown in a full-width cell when there are no rows (normally an `EmptyState`). */
  empty?: ReactNode;
  /** Under the table, e.g. `Pagination`. */
  footer?: ReactNode;
  className?: string;
};

const SKELETON_ROWS = 5;

function cellValue<T>(row: T, column: DataTableColumn<T>): ReactNode {
  if (column.render) return column.render(row);
  const value = (row as Record<string, unknown>)[column.key];
  return value === null || value === undefined ? '' : String(value);
}

/**
 * Data table for moderator and admin pages (DESIGN.md section 15 DataTable). Server-friendly:
 * without `onSortChange` it renders no event handlers. No bulk selection yet.
 */
export function DataTable<T>({
  caption,
  showCaption = false,
  columns,
  rows,
  rowKey,
  sort,
  onSortChange,
  loading = false,
  empty,
  footer,
  className,
}: DataTableProps<T>) {
  const ariaSort = (column: DataTableColumn<T>) => {
    if (!column.sortable) return undefined;
    if (sort?.key !== column.key) return 'none' as const;
    return sort.direction === 'asc'
      ? ('ascending' as const)
      : ('descending' as const);
  };

  const sortIcon = (column: DataTableColumn<T>) => {
    if (sort?.key !== column.key) return ArrowUpDown;
    return sort.direction === 'asc' ? ArrowUp : ArrowDown;
  };

  return (
    <div className={[styles.box, className].filter(Boolean).join(' ')}>
      <div
        className={styles.scroll}
        role="region"
        aria-label={caption}
        tabIndex={0}
      >
        <table className={styles.table} aria-busy={loading || undefined}>
          <caption className={showCaption ? styles.caption : 'visually-hidden'}>
            {caption}
          </caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={ariaSort(column)}
                  data-numeric={column.numeric ? '' : undefined}
                  className={`${styles.th} type-label`}
                >
                  {column.sortable && onSortChange ? (
                    <button
                      type="button"
                      className={styles.sortButton}
                      onClick={() => onSortChange(column.key)}
                    >
                      <span>{column.header}</span>
                      <Icon icon={sortIcon(column)} size={16} />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <tr key={`skeleton-${index}`} className={styles.row}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={styles.td}
                      data-numeric={column.numeric ? '' : undefined}
                    >
                      <Skeleton variant="text" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className={styles.emptyCell}>
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={rowKey(row)} className={styles.row}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={[styles.td, column.numeric && 'num']
                        .filter(Boolean)
                        .join(' ')}
                      data-numeric={column.numeric ? '' : undefined}
                    >
                      {cellValue(row, column)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
