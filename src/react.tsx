/**
 * consentbee-react-sdk - React helpers.
 *
 * Thin React wrapper around the platform's banner.js. It injects the banner
 * script and exposes the live consent state to React via context. Actions
 * (acceptAll / rejectAll / saveCustom / openSettings) delegate to the banner
 * instance that banner.js exposes on the window.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import {
  loadBanner,
  readConsent,
  subscribe,
  toGcmState,
  type Consent,
  type ConsentCategories,
  type GcmState,
  type LoadOptions,
} from './core'

type BannerInstance = {
  acceptAll: () => void
  rejectAll: () => void
  saveCustom: (c: ConsentCategories) => void
  showSettings: () => void
  showBanner: () => void
  getConsent: () => ConsentCategories
}

declare global {
  interface Window {
    __consentManager?: BannerInstance
  }
}

type ConsentContextValue = {
  consent: Consent | null
  gcmState: GcmState | null
  ready: boolean
  openSettings: () => void
  acceptAll: () => void
  rejectAll: () => void
  saveCustom: (c: ConsentCategories) => void
  reload: () => void
}

const ConsentContext = createContext<ConsentContextValue | null>(null)

export type ConsentProviderProps = {
  siteKey: string
  apiBaseUrl?: string
  children: ReactNode
} & LoadOptions

export function ConsentProvider({ siteKey, apiBaseUrl, children }: ConsentProviderProps) {
  const [consent, setConsent] = useState<Consent | null>(() => (typeof document !== 'undefined' ? readConsent() : null))
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const unsubscribe = subscribe(setConsent)

    // If the snippet was already injected elsewhere, reuse its state.
    const existing = window.__consentManager
    if (existing) {
      const c = existing.getConsent?.()
      if (c) setConsent({ categories: c, ts: Date.now(), revision: null })
    }

    // (Re)inject the banner script for this site key.
    loadBanner(siteKey, { apiBaseUrl, onReady: () => setReady(true) })

    return unsubscribe
  }, [siteKey, apiBaseUrl])

  const acceptAll = useCallback(() => window.__consentManager?.acceptAll?.(), [])
  const rejectAll = useCallback(() => window.__consentManager?.rejectAll?.(), [])
  const saveCustom = useCallback((c: ConsentCategories) => window.__consentManager?.saveCustom?.(c), [])
  const openSettings = useCallback(() => window.__consentManager?.showSettings?.(), [])
  const reload = useCallback(() => {
    if (typeof document === 'undefined') return
    setConsent(readConsent())
  }, [])

  const gcmState = useMemo(() => (consent ? toGcmState(consent.categories) : null), [consent])

  const value = useMemo<ConsentContextValue>(
    () => ({ consent, gcmState, ready, openSettings, acceptAll, rejectAll, saveCustom, reload }),
    [consent, gcmState, ready, openSettings, acceptAll, rejectAll, saveCustom, reload],
  )

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>
}

export function useConsent(): ConsentContextValue {
  const value = useContext(ConsentContext)
  if (!value) throw new Error('useConsent must be used within a <ConsentProvider>')
  return value
}

/** Convenience provider that mounts the banner and provides the context. */
export function ConsentManager({ siteKey, apiBaseUrl, children }: ConsentProviderProps) {
  return (
    <ConsentProvider siteKey={siteKey} apiBaseUrl={apiBaseUrl}>
      {children}
    </ConsentProvider>
  )
}
