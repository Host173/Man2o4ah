'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

type PendingNavigation = { type: 'href'; href: string } | { type: 'back' };

function isModifiedEvent(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

export function useUnsavedChangesGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<PendingNavigation | null>(null);
  const dirtyRef = useRef(dirty);
  const bypassRef = useRef(false);
  const sentinelPushedRef = useRef(false);

  useEffect(() => {
    dirtyRef.current = dirty;
    if (!dirty) {
      bypassRef.current = false;
    }
  }, [dirty]);

  const allowNextNavigation = useCallback(() => {
    bypassRef.current = true;
    dirtyRef.current = false;
    setPending(null);
  }, []);

  useEffect(() => {
    if (!dirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current || bypassRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (!dirtyRef.current || bypassRef.current) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        isModifiedEvent(event)
      )
        return;

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.hasAttribute('download')) return;
      if (anchor.target && anchor.target !== '_self') return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const current = new URL(window.location.href);
      if (
        url.pathname === current.pathname &&
        url.search === current.search &&
        url.hash === current.hash
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      setPending({
        type: 'href',
        href: `${url.pathname}${url.search}${url.hash}`,
      });
    };

    if (!sentinelPushedRef.current) {
      window.history.pushState(
        {
          ...(window.history.state as Record<string, unknown> | null),
          __unsavedGuard: true,
        },
        '',
        window.location.href,
      );
      sentinelPushedRef.current = true;
    }

    const handlePopState = () => {
      if (!dirtyRef.current || bypassRef.current) return;
      sentinelPushedRef.current = false;
      setPending({ type: 'back' });
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [dirty]);

  const confirmLeave = useCallback(() => {
    if (!pending) return;
    const target = pending;
    bypassRef.current = true;
    dirtyRef.current = false;
    setPending(null);

    if (target.type === 'href') {
      router.push(target.href);
    } else {
      window.history.back();
    }
  }, [pending, router]);

  const cancelLeave = useCallback(() => {
    if (
      pending?.type === 'back' &&
      !sentinelPushedRef.current &&
      dirtyRef.current
    ) {
      window.history.pushState(
        {
          ...(window.history.state as Record<string, unknown> | null),
          __unsavedGuard: true,
        },
        '',
        window.location.href,
      );
      sentinelPushedRef.current = true;
    }
    setPending(null);
  }, [pending]);

  return {
    dialogOpen: pending !== null,
    confirmLeave,
    cancelLeave,
    allowNextNavigation,
  };
}
