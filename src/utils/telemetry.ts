const VISITOR_KEY = 'malala_visitor_id';
const SESSION_KEY = 'malala_session_id';
const CONSENT_KEY = 'malala_cookie_consent';

// Generate or retrieve persistent anonymous visitor ID
export function getAnonymousVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = 'v_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}

// Generate or retrieve current session ID (lives in sessionStorage)
export function getSessionId(): string {
  if (typeof window === 'undefined') return 'server_session';
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = 's_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'session_' + Date.now();
  }
}

// Check if user has accepted the cookie consent
export function isCookieConsentAccepted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}

// Throttling map to avoid duplicate spam signals
const recentSignals = new Set<string>();
const MAX_SIGNALS_PER_SESSION = 10;
const SESSION_COUNTER_KEY = 'malala_signals_count';

/**
 * Log an anonymous tourism signal for intelligence analysis (Dinas Pariwisata).
 * Optimized for Firebase Spark Plan: deduplicates redundant signals and caps writes per session
 * to prevent exhausting daily write quotas.
 * Fully non-blocking, fail-safe, and privacy-compliant.
 */
export async function logTourismSignal(
  eventType: 'view_destination' | 'save_bookmark' | 'generate_itinerary' | 'view_event' | 'download_pdf' | 'affiliate_click' | 'session_start',
  payload: Record<string, any> = {}
): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // Strict Quota Shield: Only write high-intent conversion events (itinerary, pdf, affiliate, bookmark)
    // to Firestore. Low-intent high-volume browsing events are omitted to strictly protect monthly quota.
    if (eventType === 'session_start' || eventType === 'view_destination' || eventType === 'view_event') {
      return;
    }

    // 3. Safeguard: Global write cap per session (max 10 writes per user session)
    const currentCount = parseInt(sessionStorage.getItem(SESSION_COUNTER_KEY) || '0', 10);
    if (currentCount >= MAX_SIGNALS_PER_SESSION) {
      return; // Cap reached, preserve Firestore daily write quota
    }

    // 4. Short-term deduplication key for 15 seconds (e.g. rapid multiple clicks)
    const dedupKey = `${eventType}_${payload.targetId || payload.category || payload.duration || ''}`;
    if (recentSignals.has(dedupKey)) return;
    recentSignals.add(dedupKey);
    setTimeout(() => recentSignals.delete(dedupKey), 15000);

    const visitorId = getAnonymousVisitorId();
    const sessionId = getSessionId();

    const signalDoc = {
      visitorId,
      sessionId,
      eventType,
      timestamp: new Date().toISOString(),
      screen: window.innerWidth < 768 ? 'mobile' : 'desktop',
      language: navigator.language || 'id-ID',
      ...payload,
    };

    // Increment session counter
    sessionStorage.setItem(SESSION_COUNTER_KEY, (currentCount + 1).toString());

    // Save asynchronously without blocking UI (lazy-load Firebase only when sending a signal)
    Promise.all([
      import('firebase/firestore'),
      import('../lib/firebase'),
    ])
      .then(([{ collection, addDoc }, { db }]) => {
        return addDoc(collection(db, 'tourism_signals'), signalDoc);
      })
      .catch(() => {
        // Silently catch network or permission errors
      });
  } catch {
    // Fail-safe
  }
}
