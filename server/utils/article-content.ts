import { JSDOM, VirtualConsole } from 'jsdom'
import { Readability } from '@mozilla/readability'
import { findImageCandidates, firstWorkingImage } from './images'

const BOT_USER_AGENT = 'FrangereBot/1.0 (+https://frangere.fr)'
// Some official sites sit behind a firewall that refuses unknown bots
// (403/406/429). We retry once as a regular browser: these are public pages
// we link back to, read at a few requests per run.
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const FETCH_TIMEOUT_MS = 10000
const RETRY_AS_BROWSER = new Set([401, 403, 405, 406, 409, 429, 503])

export interface ArticlePage {
  text: string | null
  imageUrl: string | null
}

async function fetchHtml(url: string, userAgent: string): Promise<{ status: number; html: string; finalUrl: string } | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    const type = res.headers.get('content-type') || ''
    if (!res.ok || (type && !/html|xml/i.test(type))) return { status: res.status, html: '', finalUrl: res.url || url }
    return { status: res.status, html: await res.text(), finalUrl: res.url || url }
  } catch {
    return null
  }
}

/** The page's HTML, retrying once with a browser User-Agent if the bot is refused. */
export async function fetchArticleHtml(url: string): Promise<{ html: string; finalUrl: string } | null> {
  let res = await fetchHtml(url, BOT_USER_AGENT)
  if (!res || RETRY_AS_BROWSER.has(res.status)) res = await fetchHtml(url, BROWSER_USER_AGENT)
  return res?.html ? { html: res.html, finalUrl: res.finalUrl } : null
}

/**
 * RSS feeds (including every official French .gouv.fr/senat.fr/etc. feed
 * this app polls) typically only put a short teaser in <description> - the
 * real article body lives on the linked page, and so does its photo.
 *
 * One fetch gives both: the main text via Readability (the library behind
 * Firefox's Reader View, far less brittle than per-site selectors across
 * half a dozen official domains) and the article image (see
 * findArticleImage), read before Readability rewrites the document.
 *
 * Best-effort: any failure (network, unparseable page, PDF link, etc.)
 * returns nulls so the caller falls back to the RSS snippet and publishing
 * never depends on it.
 */
export async function fetchArticlePage(url: string, preferredImages: (string | null | undefined)[] = []): Promise<ArticlePage> {
  const page = await fetchArticleHtml(url)
  if (!page) return { text: null, imageUrl: await firstWorkingImage(preferredImages, url) }
  let candidates: string[] = []
  let text: string | null = null
  try {
    // Pages' own scripts and CSS are never run or loaded; silence jsdom's
    // CSS parser warnings.
    const dom = new JSDOM(page.html, { url: page.finalUrl, virtualConsole: new VirtualConsole() })
    candidates = findImageCandidates(dom.window.document, page.html, page.finalUrl)
    text = new Readability(dom.window.document).parse()?.textContent?.trim() || null
  } catch {}
  // Images the caller already had (from the feed) come first; every
  // candidate is checked to really serve an image before it is kept.
  return { text, imageUrl: await firstWorkingImage([...preferredImages, ...candidates], page.finalUrl) }
}

/** Kept for scripts that only need the text (scripts/regenerate-article.ts). */
export async function fetchFullArticleText(url: string): Promise<string | null> {
  return (await fetchArticlePage(url)).text
}
