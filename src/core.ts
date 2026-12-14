/**
 * consentbee-react-sdk - framework-agnostic core.
 *
 * This is a thin client that re-uses the platform's existing contract:
 *   - the public config endpoint (`/api/v1/config/:siteKey`),
 *   - the `cm_consent` cookie (JSON { categories, ts, revision }),
 *   - the `consent_manager_update` dataLayer event (event + consent_manager object).
 *
 * It does NOT reimplement the banner - it loads `banner.js` (via `loadBanner`)
 * and exposes its state to framework code. See `src/react.tsx` for React helpers.
 */

export type ConsentCategories = {
  necessary: boolean
  functional: boolean
  analytics: boolean
  marketing: boolean
}

export type Consent = {
  categories: ConsentCategories
  ts: number
  revision: number | null
}

export type GcmState = {
  ad_storage: 'granted' | 'denied'
  ad_user_data: 'granted' | 'denied'
  ad_personalization: 'granted' | 'denied'
  analytics_storage: 'granted' | 'denied'
  functionality_storage: 'granted' | 'denied'
  personalization_storage: 'granted' | 'denied'
  security_storage: 'granted' | 'denied'
}

/** Map the platform's consent categories to Google Consent Mode v2 states. */
export function toGcmState(categories: ConsentCategories): GcmState {
  return {
    ad_storage: categories.marketing ? 'granted' : 'denied',
    ad_user_data: categories.marketing ? 'granted' : 'denied',
    ad_personalization: categories.marketing ? 'granted' : 'denied',
    analytics_storage: categories.analytics ? 'granted' : 'denied',
    functionality_storage: categories.functional ? 'granted' : 'denied',
    personalization_storage: categories.functional ? 'granted' : 'denied',
    security_storage: 'granted',
  }
}

/** Public config subset the SDK relies on. */
export type PublicConfig = {
  domain?: string
  banner?: { position?: string; layout?: string; theme?: string }
  defaultConsent?: ConsentCategories
  integrations?: {
    gcm?: { enabled?: boolean }
    tcf?: { enabled?: boolean }
    usPrivacy?: { enabled?: boolean }
  }
}

const CONSENT_COOKIE = 'cm_consent'
const DEFAULT_CONSENT: ConsentCategories = { necessary: true, functional: false, analytics: false, marketing: false }

/** Read and parse the `cm_consent` cookie (browser only). */
export function readConsent(cookie = document.cookie): Consent | null {
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=([^;]*)`))
  if (!match) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      categories: { ...DEFAULT_CONSENT, ...(parsed.categories || {}) },
      ts: parsed.ts || 0,
      revision: parsed.revision !== undefined ? parsed.revision : null,
    }
  } catch {
    return null
  }
}

/** Map `consent_manager_update` dataLayer payload to a Consent object. */
export function consentFromEvent(payload: unknown): Consent | null {
  if (!payload || typeof payload !== 'object') return null
  const p = payload as { consent_manager?: ConsentCategories; categories?: ConsentCategories }
  const categories = p.consent_manager || p.categories
  if (!categories) return null
  return { categories: { ...DEFAULT_CONSENT, ...categories }, ts: Date.now(), revision: null }
}

export type ConsentListener = (consent: Consent) => void

/**
 * Subscribe to consent changes forwarded by banner.js through the dataLayer
 * `consent_manager_update` event. Returns an unsubscribe function.
 */
export function subscribe(callback: ConsentListener): () => void {
  const onEvent = (event: MessageEvent) => {
    if (!event.data) return
    const consent = consentFromEvent(event.data)
    if (consent) callback(consent)
  }
  window.addEventListener('message', onEvent)
  return () => window.removeEventListener('message', onEvent)
}

export type LoadOptions = {
  apiBaseUrl?: string
  /** Callback after the banner script (and its config) has loaded. */
  onReady?: () => void
}

/**
 * Inject the platform banner.js (the same script used by the dashboard snippet)
 * with the given site key. `data-site-key` drives config resolution server-side.
 */
export function loadBanner(siteKey: string, opts: LoadOptions = {}): HTMLScriptElement {
  const baseUrl = (opts.apiBaseUrl || window.location.origin).replace(/\/$/, '')
  const script = document.createElement('script')
  script.src = `${baseUrl}/banner.js`
  script.setAttribute('data-site-key', siteKey)
  script.async = true
  script.onload = () => opts.onReady?.()
  document.head.appendChild(script)
  return script
}
