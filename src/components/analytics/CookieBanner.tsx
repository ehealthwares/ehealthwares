'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getConsent, setConsent } from '@/lib/analytics';

/**
 * Informational consent banner for the public website only.
 *
 * Visit tracking is privacy-friendly and already active (no cookies), but the
 * visitor is asked before Google Analytics is loaded. The choice is stored in
 * localStorage and broadcast to <GoogleAnalytics/>.
 */
export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(getConsent() === 'unknown');
  }, []);

  if (!visible) return null;

  const choose = (value: 'accepted' | 'declined') => {
    setConsent(value);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie and analytics consent"
      data-testid="analytics-consent-banner"
      className="fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-3xl rounded-2xl border border-navy-100 bg-white/95 p-4 shadow-2xl backdrop-blur-md sm:bottom-5 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-navy-600">
          We use privacy-friendly visit analytics to understand how the site is
          used. With your permission we also load Google Analytics. Read our{' '}
          <Link
            href="/privacy-policy"
            className="font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700"
            data-testid="analytics-consent-privacy-link"
          >
            privacy policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose('declined')}
            data-testid="analytics-consent-decline"
            className="rounded-xl border border-navy-200 px-4 py-2 text-sm font-semibold text-navy-700 transition-colors hover:bg-navy-50"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => choose('accepted')}
            data-testid="analytics-consent-accept"
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
