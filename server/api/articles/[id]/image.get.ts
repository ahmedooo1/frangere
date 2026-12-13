import { prisma } from '../../../utils/prisma'
import { normalizeImageUrl } from '../../../utils/images'

const USER_AGENT = 'FrangereBot/1.0 (+https://frangere.fr)'
const FETCH_TIMEOUT_MS = 8000
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const CACHE_MAX_ENTRIES = 80
const CACHE_MAX_BYTES = 40 * 1024 * 1024
const CACHE_TTL_MS = 6 * 60 * 60 * 1000
const FAILURE_TTL_MS = 30 * 60 * 1000

interface CachedImage {
  body: Buffer | null // null = the source refused or had no usable image
  type: string
  at: number
}

// Small in-memory cache: list pages show many cards at once, and every
// visitor would otherwise make our server re-download the same gouv.fr
// photos. Insertion order doubles as LRU order (entries are re-inserted on
// hit), bounded by both count and total bytes.
const cache = new Map<string, CachedImage>()
let cachedBytes = 0

function remember(id: string, entry: CachedImage) {
  const previous = cache.get(id)
  if (previous?.body) cachedBytes -= previous.body.length
  cache.delete(id)
  cache.set(id, entry)
  if (entry.body) cachedBytes += entry.body.length
  while (cache.size > CACHE_MAX_ENTRIES || cachedBytes > CACHE_MAX_BYTES) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    const dropped = cache.get(oldest)
    if (dropped?.body) cachedBytes -= dropped.body.length
    cache.delete(oldest)
  }
}

async function download(imageUrl: string, referer: string): Promise<CachedImage> {
  const failed: CachedImage = { body: null, type: '', at: Date.now() }
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
    const res = await fetch(imageUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8',
        Referer: referer
      },
      signal: controller.signal
    })
    clearTimeout(timeout)
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
    if (!res.ok || !type.startsWith('image/')) return failed
    const declared = Number(res.headers.get('content-length') || 0)
    if (declared > MAX_IMAGE_BYTES) return failed
    const body = Buffer.from(await res.arrayBuffer())
    if (!body.length || body.length > MAX_IMAGE_BYTES) return failed
    return { body, type, at: Date.now() }
  } catch {
    return failed
  }
}

/**
 * Serves an article's source image from our own domain. The pages use this
 * instead of hot-linking the gouv.fr URL: official sites increasingly block
 * cross-site embedding (Cross-Origin-Resource-Policy, referer checks), which
 * makes the images silently disappear. It is also the og:image that WhatsApp
 * and other link previews fetch. Only ever proxies the imageUrl already
 * stored for a real published article (looked up by id), never an arbitrary
 * URL, to avoid an open proxy.
 */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, statusMessage: 'Missing article id' })

  let entry = cache.get(id)
  const ttl = entry?.body ? CACHE_TTL_MS : FAILURE_TTL_MS
  if (!entry || Date.now() - entry.at > ttl) {
    const article = await prisma.article.findUnique({
      where: { id },
      select: { imageUrl: true, sourceUrl: true, status: true }
    })
    if (!article || article.status !== 'PUBLISHED') {
      throw createError({ statusCode: 404, statusMessage: 'No image for this article' })
    }
    // Older rows may hold a relative or entity-encoded og:image: resolve it
    // against the article's own page, as the pipeline now does on capture.
    const imageUrl = normalizeImageUrl(article.imageUrl, article.sourceUrl)
    entry = imageUrl ? await download(imageUrl, article.sourceUrl) : { body: null, type: '', at: Date.now() }
  }
  remember(id, entry)

  if (!entry.body) {
    setResponseHeader(event, 'cache-control', 'public, max-age=600')
    throw createError({ statusCode: 404, statusMessage: 'No image for this article' })
  }

  setResponseHeader(event, 'content-type', entry.type)
  setResponseHeader(event, 'content-length', entry.body.length)
  setResponseHeader(event, 'cache-control', 'public, max-age=86400, stale-while-revalidate=604800')
  setResponseHeader(event, 'x-content-type-options', 'nosniff')
  return entry.body
})
