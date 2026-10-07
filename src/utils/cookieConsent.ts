/**
 * Cookie Consent & Anonymous Session Utility for CodeWithKakes
 * 
 * Legally and technically compliant cookie consent management.
 * - Stores user consent level ('all' | 'recommended')
 * - Tracks consent policy version to invalidate outdated consents
 * - Restricts optional analytics/tracking strictly until explicit user consent
 * - Manages non-sensitive anonymous visitor session identification
 */

export type ConsentLevel = 'all' | 'recommended';

export interface CookieConsentState {
  consent: ConsentLevel | null;
  version: string | null;
  isConsentValid: boolean;
  hasConsentedToAnalytics: boolean;
}

export const COOKIE_CONSENT_KEY = 'cookie_consent';
export const COOKIE_VERSION_KEY = 'cookie_consent_version';
export const CURRENT_CONSENT_VERSION = '1.0';
export const ANONYMOUS_SESSION_KEY = 'cwk_session_id';

/**
 * Safe cookie getter (browser-safe, SSR-safe)
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + encodeURIComponent(name) + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

/**
 * Safe cookie setter with security attributes (SameSite=Lax, Path=/, Max-Age)
 */
export function setCookie(name: string, value: string, days = 365): void {
  if (typeof document === 'undefined') return;
  const maxAge = days * 24 * 60 * 60;
  const isSecure = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isSecure ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secureFlag}`;
}

/**
 * Delete a cookie
 */
export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; Path=/; Max-Age=0; SameSite=Lax`;
}

/**
 * Retrieve current cookie consent state and version validity
 */
export function getCookieConsent(): CookieConsentState {
  const consent = getCookie(COOKIE_CONSENT_KEY) as ConsentLevel | null;
  const version = getCookie(COOKIE_VERSION_KEY);

  const isConsentValid =
    (consent === 'all' || consent === 'recommended') &&
    version === CURRENT_CONSENT_VERSION;

  return {
    consent: isConsentValid ? consent : null,
    version,
    isConsentValid,
    hasConsentedToAnalytics: isConsentValid && consent === 'all',
  };
}

/**
 * Save user consent choice ('all' or 'recommended')
 */
export function setCookieConsent(level: ConsentLevel): void {
  setCookie(COOKIE_CONSENT_KEY, level, 365);
  setCookie(COOKIE_VERSION_KEY, CURRENT_CONSENT_VERSION, 365);

  // Dispatch custom event for real-time reactivity across components and analytics services
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('cwk_cookie_consent_changed', {
        detail: {
          consent: level,
          version: CURRENT_CONSENT_VERSION,
          hasConsentedToAnalytics: level === 'all',
        },
      })
    );
  }
}

/**
 * Reset / Re-prompt consent (e.g. for testing or policy updates)
 */
export function resetCookieConsent(): void {
  deleteCookie(COOKIE_CONSENT_KEY);
  deleteCookie(COOKIE_VERSION_KEY);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('cwk_cookie_consent_changed', {
        detail: {
          consent: null,
          version: null,
          hasConsentedToAnalytics: false,
        },
      })
    );
  }
}

/**
 * Check if optional analytics tracking is currently permitted
 */
export function hasConsentedToAnalytics(): boolean {
  return getCookieConsent().hasConsentedToAnalytics;
}

/**
 * Generate or retrieve an anonymous session identifier
 * Contains NO personally identifiable information (no email, IP, names, or auth tokens).
 */
export function getOrCreateAnonymousSessionId(): string {
  if (typeof window === 'undefined') return 'server_session';

  let sessionId = getCookie(ANONYMOUS_SESSION_KEY);
  if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
    // Session cookie: 1 day expiry
    setCookie(ANONYMOUS_SESSION_KEY, sessionId, 1);
  }
  return sessionId;
}
