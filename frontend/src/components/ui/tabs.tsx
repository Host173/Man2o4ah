'use client';

import { useRef, type ComponentPropsWithRef, type KeyboardEvent } from 'react';
import styles from './tabs.module.css';

export type TabItem = { id: string; label: string; count?: number };

export type TabsProps = Omit<
  ComponentPropsWithRef<'div'>,
  'onSelect' | 'children'
> & {
  /** Accessible name of the tab list. */
  'aria-label': string;
  tabs: TabItem[];
  selectedId: string;
  onSelect: (id: string) => void;
};

/** DOM id of a tab button. */
export function tabId(id: string): string {
  return `tab-${id}`;
}

/** DOM id of a tab panel. */
export function tabPanelId(id: string): string {
  return `tabpanel-${id}`;
}

/** Props for the caller's panel so its ids line up with the tab: `<div {...tabPanelProps('rooms')}>`. */
export function tabPanelProps(id: string) {
  return {
    id: tabPanelId(id),
    role: 'tabpanel' as const,
    'aria-labelledby': tabId(id),
    tabIndex: 0,
  };
}

/**
 * WAI-ARIA tabs (DESIGN.md sections 3.1 and 13): roving tabindex, arrow keys, Home and End.
 * Selection follows focus. Panels are rendered by the caller with `tabPanelProps`.
 */
export function Tabs({
  tabs,
  selectedId,
  onSelect,
  className,
  'aria-label': ariaLabel,
  ...rest
}: TabsProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const moveTo = (index: number) => {
    const tab = tabs[(index + tabs.length) % tabs.length];
    if (!tab) return;
    buttons.current.get(tab.id)?.focus();
    onSelect(tab.id);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    switch (event.key) {
      case 'ArrowRight':
        moveTo(index + 1);
        break;
      case 'ArrowLeft':
        moveTo(index - 1);
        break;
      case 'Home':
        moveTo(0);
        break;
      case 'End':
        moveTo(tabs.length - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      className={[styles.tablist, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {tabs.map((tab, index) => {
        const selected = tab.id === selectedId;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) buttons.current.set(tab.id, node);
              else buttons.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            id={tabId(tab.id)}
            aria-selected={selected}
            aria-controls={tabPanelId(tab.id)}
            tabIndex={selected ? 0 : -1}
            className={`${styles.tab} type-label`}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {tab.label}
            {tab.count !== undefined && ' '}
            {tab.count !== undefined && (
              <span className={`${styles.count} num`}>{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
