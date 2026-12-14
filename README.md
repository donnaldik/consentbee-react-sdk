# consentbee-react-sdk

[![CI](https://github.com/donnaldik/consentbee-react-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/donnaldik/consentbee-react-sdk/actions/workflows/ci.yml)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![License MIT](https://img.shields.io/badge/license-MIT-blue)

React and Next.js SDK for [ConsentBee](https://consentbee.com), a GDPR / CCPA consent platform with Google Consent Mode v2, IAB TCF 2.2 and US privacy support.

The SDK is a thin client. It loads the same `banner.js` that the ConsentBee dashboard snippet uses and exposes the live consent state to React. Config resolution, consent logging, Consent Mode, TCF and US privacy all stay on the platform, so the SDK never drifts from what the banner actually does.

## Usage

```tsx
import { ConsentManager, useConsent } from 'consentbee-react-sdk/react'

export default function App() {
  return (
    <ConsentManager siteKey="your-site-key" apiBaseUrl="https://consentbee.com">
      <Analytics />
    </ConsentManager>
  )
}

function Analytics() {
  const { consent, gcmState, openSettings } = useConsent()
  // consent.categories: { necessary, functional, analytics, marketing }
  // gcmState: the same categories mapped to Google Consent Mode v2 keys
  if (!consent?.categories.analytics) return null
  return <AnalyticsScripts />
}
```

`apiBaseUrl` is the ConsentBee origin. Without it the SDK loads `banner.js` from the current site, which is only right for a self-hosted install served from the same origin.

`useConsent()` returns:

| Field | Description |
|---|---|
| `consent` | `{ categories, ts, revision }` or `null` before the visitor decides |
| `gcmState` | Google Consent Mode v2 state (`ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`, ...) |
| `ready` | `true` once `banner.js` has loaded |
| `acceptAll`, `rejectAll`, `saveCustom(categories)`, `openSettings` | delegate to the live banner instance |
| `reload` | re-read consent from the cookie |

### Framework-agnostic core

`consentbee-react-sdk` (without `/react`) exports `loadBanner`, `readConsent`, `consentFromEvent`, `toGcmState` and `subscribe` for Vue, Svelte or plain TypeScript.

## How it works

1. `ConsentProvider` injects `<script src="{apiBaseUrl}/banner.js" data-site-key="...">`.
2. `banner.js` fetches `/api/v1/config/:siteKey`, renders the banner and logs consent to `/api/v1/consent`.
3. The SDK reads the `cm_consent` cookie (`{ categories, ts, revision }`) for the initial state, so a returning visitor's consent is known before the banner script finishes loading.
4. It mirrors the banner's `consent_manager_update` event into React state.
5. `toGcmState` maps categories to Consent Mode v2: marketing drives `ad_*`, analytics drives `analytics_storage`, functional drives `functionality_storage` and `personalization_storage`, and `security_storage` is always granted.

## Development

```bash
npm install
npm run typecheck   # tsc --noEmit, strict mode
npm test            # core tests in Node, no browser needed
npm run build       # emits dist/ with type declarations
```

CI runs typecheck, tests and build on Node 20, 22 and 24.

## Related

- [consentbee-wordpress](https://github.com/donnaldik/consentbee-wordpress) - the WordPress plugin for the same platform

## Author

Lukáš Davidovič ([@donnaldik](https://github.com/donnaldik)) - full-stack developer, Košice, Slovakia.

## License

MIT, see [LICENSE](LICENSE).
