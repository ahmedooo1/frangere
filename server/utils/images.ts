const META_KEYS = ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']

// Site-wide artwork that pages put in og:image or around the article: a
// logo is worse than no picture, so these never count as the article photo.
const NOT_A_PHOTO = /(logo|marianne|favicon|apple-touch|icon|picto|sprite|avatar|placeholder|blank|pixel|spacer|badge|partage|share|default[-_]?og|og[-_]?default|\.svg(\?|#|$)|\.gif(\?|#|$))/i
const MIN_SIDE = 150 // px, when the page declares a size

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
 * Turns a raw image value into an absolute http(s) URL: decodes HTML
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

// CMS templates sometimes print an unset value into the URL: service-public
// declares og:image ".../actu/extralarge/null" on every article.
const PLACEHOLDER = /\/(null|undefined|none|nan|false|0)(\.[a-z0-9]+)?\/?$/i

export function isLikelyPhoto(url: string): boolean {
  let path = url
  try {
    path = new URL(url).pathname
  } catch {}
  return !NOT_A_PHOTO.test(path) && !PLACEHOLDER.test(path) && path !== '/' && path !== ''
}

/** Largest candidate of a srcset ("a.jpg 480w, b.jpg 1024w"), else the first. */
function bestFromSrcset(srcset: string | null | undefined): string | null {
  if (!srcset) return null
  let best: { url: string; size: number } | null = null
  for (const part of srcset.split(',')) {
    const [url, descriptor] = part.trim().split(/\s+/)
    if (!url) continue
    const size = Number.parseFloat(descriptor || '') || 0
    if (!best || size > best.size) best = { url, size }
  }
  return best?.url ?? null
}

/**
 * og:image / twitter:image from raw HTML (property= or name=, either
 * attribute order), skipping site logos.
 */
function metaImages(html: string, pageUrl?: string | null): string[] {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? []
  const found: string[] = []
  for (const key of META_KEYS) {
    for (const tag of tags) {
      const keyMatch = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)
      if (!keyMatch || keyMatch[1].toLowerCase() !== key) continue
      const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1]
      const url = normalizeImageUrl(content, pageUrl)
      if (url && isLikelyPhoto(url)) found.push(url)
    }
  }
  return found
}

export function extractOgImage(html: string, pageUrl?: string | null): string | null {
  return metaImages(html, pageUrl)[0] ?? null
}

function jsonLdImage(document: Document, pageUrl: string): string | null {
  const pick = (value: any): string | null => {
    if (!value) return null
    if (typeof value === 'string') return value
    if (Array.isArray(value)) return pick(value[0])
    return value.url || value.contentUrl || null
  }
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(script.textContent || '')
      for (const node of [data, ...(Array.isArray(data) ? data : []), ...(data?.['@graph'] || [])]) {
        const url = normalizeImageUrl(pick(node?.image) || pick(node?.thumbnailUrl), pageUrl)
        if (url && isLikelyPhoto(url)) return url
      }
    } catch {}
  }
  return null
}

function bodyImages(document: Document, pageUrl: string): string[] {
  const found: string[] = []
  const roots = [
    ...document.querySelectorAll('article, main, [role="main"], #main, #contenu, .fr-container, .content, .article')
  ]
  const scopes: ParentNode[] = roots.length ? roots : [document.body ?? document]
  for (const scope of scopes) {
    for (const img of scope.querySelectorAll('img')) {
      if (img.closest('header, footer, nav, aside, [role="banner"], [role="navigation"], .fr-header, .fr-footer')) continue
      const width = Number(img.getAttribute('width') || 0)
      const height = Number(img.getAttribute('height') || 0)
      if ((width && width < MIN_SIDE) || (height && height < MIN_SIDE)) continue
      const raw =
        bestFromSrcset(img.getAttribute('srcset') || img.getAttribute('data-srcset')) ||
        img.getAttribute('data-src') ||
        img.getAttribute('data-lazy-src') ||
        img.getAttribute('src')
      const url = normalizeImageUrl(raw, pageUrl)
      if (url && isLikelyPhoto(url)) found.push(url)
    }
    for (const source of scope.querySelectorAll('picture source[srcset]')) {
      const url = normalizeImageUrl(bestFromSrcset(source.getAttribute('srcset')), pageUrl)
      if (url && isLikelyPhoto(url)) found.push(url)
    }
  }
  return found
}

/**
 * The article's possible illustrations, from the most explicit signal to
 * the least: og:image / twitter:image, JSON-LD "image", link rel=image_src,
 * then real photos inside the article body (many official pages show a
 * photo but declare none, the site logo, or a broken address). We
 * deliberately never generate images: a real photo from the source is more
 * trustworthy than an AI stand-in. Call before Readability, which rewrites
 * the document.
 */
export function findImageCandidates(document: Document, html: string, pageUrl: string): string[] {
  const imageSrc = normalizeImageUrl(document.querySelector('link[rel="image_src"]')?.getAttribute('href'), pageUrl)
  const all = [
    ...metaImages(html, pageUrl),
    jsonLdImage(document, pageUrl),
    imageSrc && isLikelyPhoto(imageSrc) ? imageSrc : null,
    ...bodyImages(document, pageUrl)
  ]
  return [...new Set(all.filter((u): u is string => Boolean(u)))]
}

export function findArticleImage(document: Document, html: string, pageUrl: string): string | null {
  return findImageCandidates(document, html, pageUrl)[0] ?? null
}

const CHECK_TIMEOUT_MS = 8000
const MAX_CHECKS = 4

/** True when the address really answers with an image (a declared og:image can be dead). */
export async function imageWorks(url: string, referer: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'FrangereBot/1.0 (+https://frangere.fr)', Accept: 'image/*', Referer: referer },
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS)
    })
    const ok = res.ok && (res.headers.get('content-type') || '').toLowerCase().startsWith('image/')
    await res.body?.cancel().catch(() => {})
    return ok
  } catch {
    return false
  }
}

/** The first candidate that actually serves an image, checking a few at most. */
export async function firstWorkingImage(candidates: (string | null | undefined)[], referer: string): Promise<string | null> {
  const unique = [...new Set(candidates.filter((u): u is string => Boolean(u) && isLikelyPhoto(u!)))]
  for (const url of unique.slice(0, MAX_CHECKS)) {
    if (await imageWorks(url, referer)) return url
  }
  return null
}
