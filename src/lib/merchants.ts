import type { Transaction } from './types'

export interface MerchantGroup {
  /** Normalized grouping key */
  key: string
  /** Cleaned, human-friendly display name */
  name: string
  /** Number of transactions in this group */
  count: number
  /** Net spend in cents (purchases minus refunds); positive = money spent */
  totalSpentCents: number
}

/** Common payment-processor / aggregator prefixes that hide the real merchant. */
const PREFIXES = [
  'tst*',
  'sq *',
  'sq*',
  'sp *',
  'sp*',
  'py *',
  'py*',
  'paypal *',
  'paypal*',
  'pp*',
  'pp *',
  'ebay o*',
  'wl *',
  'wl*',
  'in *',
  'in*',
  'pos ',
  'pos debit ',
  'purchase ',
  'recurring payment ',
  'checkcard ',
]

/** Canonical aliases: once normalized, map noisy variants to a single brand. */
const ALIASES: { pattern: RegExp; name: string }[] = [
  { pattern: /^(amazon|amzn|amazonprime|primevideo|amazonmktpl?)/, name: 'Amazon' },
  { pattern: /^(safeway)/, name: 'Safeway' },
  { pattern: /^(walmart|wal mart|wm supercenter)/, name: 'Walmart' },
  { pattern: /^(target)/, name: 'Target' },
  { pattern: /^(costco)/, name: 'Costco' },
  { pattern: /^(wholefds|wholefoods|whole foods)/, name: 'Whole Foods' },
  { pattern: /^(traderjoe|trader joe)/, name: "Trader Joe's" },
  { pattern: /^(starbucks|sbux)/, name: 'Starbucks' },
  { pattern: /^(uber eats|ubereats)/, name: 'Uber Eats' },
  { pattern: /^(uber)/, name: 'Uber' },
  { pattern: /^(lyft)/, name: 'Lyft' },
  { pattern: /^(doordash|dd \*|doordash\*)/, name: 'DoorDash' },
  { pattern: /^(netflix)/, name: 'Netflix' },
  { pattern: /^(spotify)/, name: 'Spotify' },
  { pattern: /^(apple\.?com|apple store|applecom)/, name: 'Apple' },
  { pattern: /^(google|googl)/, name: 'Google' },
  { pattern: /^(microsoft|msft)/, name: 'Microsoft' },
  { pattern: /^(shell)/, name: 'Shell' },
  { pattern: /^(chevron)/, name: 'Chevron' },
  { pattern: /^(mcdonald)/, name: "McDonald's" },
  { pattern: /^(cvs)/, name: 'CVS' },
  { pattern: /^(walgreens)/, name: 'Walgreens' },
  { pattern: /^(home depot|homedepot|the home depot)/, name: 'Home Depot' },
]

const US_STATES = new Set([
  'al','ak','az','ar','ca','co','ct','de','fl','ga','hi','id','il','in','ia','ks','ky','la','me',
  'md','ma','mi','mn','ms','mo','mt','ne','nv','nh','nj','nm','ny','nc','nd','oh','ok','or','pa',
  'ri','sc','sd','tn','tx','ut','vt','va','wa','wv','wi','wy',
])

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

/**
 * Derive a merchant key + display name from a raw transaction description.
 * Heuristic: strip processor prefixes, store numbers, reference codes, and
 * trailing location/state tokens, then collapse to the leading brand words.
 */
export function merchantName(description: string): { key: string; name: string } {
  let s = description.toLowerCase().trim()

  // Strip known processor prefixes (possibly stacked, e.g. "sq *tst* ...")
  let changed = true
  while (changed) {
    changed = false
    for (const p of PREFIXES) {
      if (s.startsWith(p)) {
        s = s.slice(p.length).trim()
        changed = true
      }
    }
  }

  // Cut at a star/asterisk separator used by aggregators (keep the part after)
  // but only if the prefix part is short noise; otherwise keep the leading brand.
  const starIdx = s.indexOf('*')
  if (starIdx >= 0 && starIdx <= 4) s = s.slice(starIdx + 1).trim()

  // Remove store/reference numbers like "#1234", "store 0456"
  s = s.replace(/#\s*\d+/g, ' ')
  s = s.replace(/\bstore\s*\d+/g, ' ')

  // Remove long digit runs and alphanumeric reference codes
  s = s.replace(/\b\d{3,}\b/g, ' ')
  s = s.replace(/\b[a-z]*\d+[a-z0-9]*\b/g, ' ')

  // Normalize separators to spaces
  s = s.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

  // Drop a trailing 2-letter US state token (e.g. "safeway seattle wa")
  const parts = s.split(' ')
  if (parts.length > 1 && US_STATES.has(parts[parts.length - 1])) parts.pop()

  // Collapse to the leading up-to-3 words as the brand signature
  const brand = parts.slice(0, 3).join(' ').trim()
  const key = (brand || s || description.toLowerCase().trim()).trim()

  // Apply canonical aliases
  for (const a of ALIASES) {
    if (a.pattern.test(key)) return { key: a.name.toLowerCase(), name: a.name }
  }

  const display = key ? titleCase(key) : description.trim() || '(unknown)'
  return { key: key || display.toLowerCase(), name: display }
}

/**
 * Group spending transactions by normalized merchant.
 * Only purchase/refund kinds are considered (payments, fees, interest are not merchants).
 * Refunds reduce a merchant's net spend. Returns the top `topN` by net spend.
 */
export function groupByMerchant(
  transactions: Transaction[],
  topN = 20,
): { groups: MerchantGroup[]; totalMerchants: number } {
  const map = new Map<string, MerchantGroup>()

  for (const t of transactions) {
    if (t.duplicate) continue
    if (t.kind !== 'purchase' && t.kind !== 'refund') continue
    const { key, name } = merchantName(t.description)
    const spend = -t.amountCents // debt impact: purchase positive, refund negative
    const existing = map.get(key)
    if (existing) {
      existing.count += 1
      existing.totalSpentCents += spend
    } else {
      map.set(key, { key, name, count: 1, totalSpentCents: spend })
    }
  }

  const all = Array.from(map.values())
  const groups = [...all]
    .sort((a, b) => b.totalSpentCents - a.totalSpentCents || b.count - a.count)
    .slice(0, topN)

  return { groups, totalMerchants: all.length }
}
