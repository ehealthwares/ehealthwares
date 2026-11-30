'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
  captureUtm,
  getSessionId,
  getStoredUtm,
  sendAnalyticsEvent,
} from '@/lib/analytics';

type PageState = {
  path: string;
  startedAt: number;
};

/**
 * Emits pageview events on route changes and engagement (`leave`) events with
 * dwell time when the page is hidden or unloaded.
 *
 * Mount inside a <Suspense> boundary because it uses useSearchParams.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = useRef<PageState | null>(null);
  const sessionId = useRef<string>('');

  if (!sessionId.current) {
    sessionId.current = getSessionId();
  }

  // Capture UTM attribution once per session.
  useEffect(() => {
    if (!searchParams) return;
    captureUtm(searchParams);
  }, [searchParams]);

  // Pageview per path change; close the previous page first.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = pathname || '/';

    const previous = current.current;
    if (previous && previous.path !== path) {
      sendAnalyticsEvent({
        type: 'leave',
        path: previous.path,
        sessionId: sessionId.current,
        durationMs: Date.now() - previous.startedAt,
      });
    }

    current.current = { path, startedAt: Date.now() };
    sendAnalyticsEvent({
      type: 'pageview',
      path,
      title: document.title,
      sessionId: sessionId.current,
      referrer: document.referrer || undefined,
      utm: getStoredUtm(),
      screen: `${window.screen.width}x${window.screen.height}`,
      language: navigator.language,
    });
  }, [pathname]);

  // Flush dwell time when the tab is hidden/closed.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const flush = () => {
      const page = current.current;
      if (!page) return;
      sendAnalyticsEvent({
        type: 'leave',
        path: page.path,
        sessionId: sessionId.current,
        durationMs: Date.now() - page.startedAt,
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return null;
}
