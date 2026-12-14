/**
 * Verifies the framework-agnostic SDK core against the real platform contract.
 * Runs in Node (no browser) via `tsx`; `readConsent` is tested with an explicit
 * cookie string so the browser-only default (`document.cookie`) is never hit.
 */
import { toGcmState, consentFromEvent, readConsent } from '../src/core'

let pass = 0
let fail = 0
function check(name: string, cond: boolean) {
  if (cond) { pass++; console.log('PASS', name) } else { fail++; console.log('FAIL', name) }
}

// toGcmState: categories -> Google Consent Mode v2
const g = toGcmState({ necessary: true, functional: true, analytics: true, marketing: false })
check('gcm ad_storage denied (marketing off)', g.ad_storage === 'denied')
check('gcm analytics_storage granted', g.analytics_storage === 'granted')
check('gcm functionality_storage granted', g.functionality_storage === 'granted')
check('gcm security_storage granted', g.security_storage === 'granted')

const g2 = toGcmState({ necessary: true, functional: false, analytics: false, marketing: true })
check('gcm ad_personalization granted (marketing on)', g2.ad_personalization === 'granted')

// consentFromEvent: banner.js dataLayer payload
const c = consentFromEvent({ consent_manager: { necessary: true, functional: false, analytics: true, marketing: true } })
check('consentFromEvent parses consent_manager', !!c && c.categories.analytics === true && c.categories.marketing === true)

// readConsent: cm_consent cookie (JSON) matching banner.js format
const cookie =
  'cm_consent=' +
  encodeURIComponent(JSON.stringify({ categories: { necessary: true, functional: true, analytics: false, marketing: false }, ts: 12345, revision: 1 }))
const rc = readConsent(cookie)
check('readConsent parses cm_consent', !!rc)
check('readConsent categories.functional', rc?.categories.functional === true)
check('readConsent ts', rc?.ts === 12345)
check('readConsent revision', rc?.revision === 1)
check('readConsent fills defaults', rc?.categories.analytics === false)

check('readConsent null when absent', readConsent('other=1') === null)
check('readConsent null on malformed', readConsent('cm_consent=not-json') === null)

console.log(`\nSDK core: ${pass}/${pass + fail} PASS`)
process.exit(fail ? 1 : 0)
