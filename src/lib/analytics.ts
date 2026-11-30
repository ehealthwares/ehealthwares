/**
 * Privacy-friendly visit tracking for the eHealthwares website.
 *
 * - No cookies: the session id lives in sessionStorage and the server derives
 *   a daily-rotating visitor hash from IP + user agent.
 * - Tracking runs from the first pageview; the consent choice is attached to
 *   every event and separately gates Google Analytics.
 */

export const ANALYTICS_ENDPOINT =
  process.env.NEXT_PUBLIC_ANALYTICS_ENDPOINT ||
  '/api/ehealthwares/analytics/events';

const SESSION_KEY = 'ehealthwares_analytics_session';
const UTM_KEY = 'ehealthwares_analytics_utm';
const CONSENT_KEY = 'ehealthwares_analytics_consent';
export const CONSENT_EVENT = 'ehealthwares:analytics-consent';

export type AnalyticsConsent = 'accepted' | 'declined' | 'unknown';

type Utm = {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
};

type TrackPayload = {
  type?: 'pageview' | 'leave' | 'event';
  path: string;
  title?: string;
  sessionId: string;
  referrer?: string;
  utm?: Utm;
  screen?: string;
  language?: string;
  consent?: AnalyticsConsent;
  durationMs?: number;
  eventName?: string;
};

function safeStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function getSessionId(): string {
  const storage = safeStorage('session');
  if (!storage) return 'server';
  let id = storage.getItem(SESSION_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    storage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function getConsent(): AnalyticsConsent {
  const storage = safeStorage('local');
  if (!storage) return 'unknown';
  const value = storage.getItem(CONSENT_KEY);
  return value === 'accepted' || value === 'declined' ? value : 'unknown';
}

export function setConsent(consent: Exclude<AnalyticsConsent, 'unknown'>): void {
  const storage = safeStorage('local');
  storage?.setItem(CONSENT_KEY, consent);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(CONSENT_EVENT, { detail: { consent } })
    );
  }
}

export function getStoredUtm(): Utm | undefined {
  const storage = safeStorage('session');
  const raw = storage?.getItem(UTM_KEY);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as Utm;
  } catch {
    return undefined;
  }
}

/** Capture UTM parameters once per session so later routes keep attribution. */
export function captureUtm(search: URLSearchParams): Utm | undefined {
  const existing = getStoredUtm();
  if (existing) return existing;

  const utm: Utm = {
    source: search.get('utm_source') ?? undefined,
    medium: search.get('utm_medium') ?? undefined,
    campaign: search.get('utm_campaign') ?? undefined,
    term: search.get('utm_term') ?? undefined,
    content: search.get('utm_content') ?? undefined,
  };
  if (!Object.values(utm).some(Boolean)) return undefined;

  safeStorage('session')?.setItem(UTM_KEY, JSON.stringify(utm));
  return utm;
}

export function sendAnalyticsEvent(payload: TrackPayload): void {
  if (typeof window === 'undefined') return;
  if (process.env.NEXT_PUBLIC_ANALYTICS_DISABLED === '1') return;

  const body = JSON.stringify({
    site: 'website',
    type: payload.type ?? 'pageview',
    path: payload.path,
    title: payload.title,
    sessionId: payload.sessionId,
    referrer: payload.referrer,
    utm: payload.utm,
    screen: payload.screen,
    language: payload.language,
    consent: payload.consent ?? getConsent(),
    durationMs: payload.durationMs,
    eventName: payload.eventName,
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      const ok = navigator.sendBeacon(ANALYTICS_ENDPOINT, blob);
      if (ok) return;
    }
  } catch {
    // fall through to fetch
  }

  try {
    void fetch(ANALYTICS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    });
  } catch {
    // analytics must never break the page
  }
}
