export interface ShareableArticle {
  id: string
  titleAr: string
  titleFr: string | null
  tldrAr: string[]
  tldrFr: string[]
  imageUrl?: string | null
}

export const SITE_URL = 'https://frangere.aaweb.fr'

export function articleUrl(id: string) {
  return `${SITE_URL}/article/${id}`
}

export function articleImageUrl(id: string) {
  return `${SITE_URL}/api/articles/${encodeURIComponent(id)}/image`
}

export function useShare() {
  const { locale } = useLocale()

  function buildShareText(article: ShareableArticle) {
    const isAr = locale.value === 'ar'
    const title = isAr ? article.titleAr : article.titleFr || article.titleAr
    const tldr = (isAr ? article.tldrAr : article.tldrFr) || []
    const url = articleUrl(article.id)

    // WhatsApp's own formatting: *bold* with single asterisks. The AI writes
    // Markdown **bold**, which WhatsApp would show as literal asterisks.
    const whatsappBold = (line: string) => line.replace(/\*\*(.+?)\*\*/g, '*$1*')
    const bullets = tldr.map((point) => `• ${whatsappBold(point.trim())}`).join('\n')
    const readMore = isAr ? 'التفاصيل كاملة عبر فرانجير' : 'Détails complets sur Frangère'

    return `📌 ${title}\n\n${bullets}\n\n📖 ${readMore}\n${url}`
  }

  function openWhatsApp(text: string) {
    const href = `https://wa.me/?text=${encodeURIComponent(text)}`
    const win = window.open(href, '_blank', 'noopener')
    // Popup blocked (or no new window possible): go there in this tab.
    if (!win) window.location.href = href
  }

  /**
   * Shares the article as text with its link. The photo reaches WhatsApp
   * through the link preview (the article page's og:image), not as an
   * attached file: attaching a file meant downloading it first, and that
   * wait made mobile browsers refuse the share sheet (it must open straight
   * from the tap), while WhatsApp on iPhone dropped the text and link when a
   * file came with it. navigator.share is therefore called with no await
   * before it.
   */
  async function shareArticle(article: ShareableArticle) {
    const text = buildShareText(article)

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
        return
      } catch (err: any) {
        // User closed the share sheet without picking anything - not an error.
        if (err?.name === 'AbortError') return
        // Otherwise (NotAllowedError, unsupported payload...): fall through.
      }
    }

    // Desktop / browsers without a share sheet: WhatsApp click-to-chat.
    openWhatsApp(text)
  }

  return { shareArticle }
}
