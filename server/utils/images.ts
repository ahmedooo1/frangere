const USER_AGENT = 'FrangereBot/1.0 (+https://frangere.fr)'
const FETCH_TIMEOUT_MS = 8000

const META_KEYS = ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/g, '&')
    .replace(/&#x0*26;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .trim()
}

/**
 * Turns a raw og:image value into an absolute http(s) URL: decodes HTML
 * entities ("&amp;" in query strings breaks the URL), and resolves relative
 * or protocol-relative paths against the article's own page. Returns null
 * for anything that isn't a usable web image address.
 */
export function normalizeImageUrl(raw: string | null | undefined, pageUrl?: string | null): string | null {
  if (!raw) return null
  const value = decodeEntities(raw)
  if (!value || value.startsWith('data:')) return null
  try {
    const url = pageUrl ? new URL(value, pageUrl) : new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

/**
 * Extracts the article's real illustration (og:image, or twitter:image as a
 * fallback) straight from its raw HTML, if present. We deliberately never
 * generate images - a real photo from the official source is more
 * trustworthy than an AI-generated stand-in. Accepts both property= and
 * name= and either attribute order, since official sites vary.
 */
export function extractOgImage(html: string, pageUrl?: string | null): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? []
  for (const key of META_KEYS) {
    for (const tag of tags) {
      const keyMatch = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)
      if (!keyMatch || keyMatch[1].toLowerCase() !== key) continue
      const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1]
      const url = normalizeImageUrl(content, pageUrl)
      if (url) return url
    }
  }
  return null
}

/**
 * Fetches a page just to pull its og:image - used by the live RSS pipeline,
 * which (unlike the backfill scraper) doesn't already have the article's
 * HTML in hand. Best-effort: any failure just means no image, never blocks
 * publishing.
 */
export async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: controller.signal })
    clearTimeout(timeout)
    if (!res.ok) return null
    return extractOgImage(await res.text(), res.url || url)
  } catch {
    return null
  }
}
