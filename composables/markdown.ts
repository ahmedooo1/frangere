function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function renderInline(text: string): string {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

/**
 * The AI occasionally emits basic Markdown (bold, bullet lists) in body/tldr/
 * steps text despite being asked for plain prose - e.g. weather-alert levels
 * naturally come out as an intro sentence followed by a "* **Vent**: ..."
 * list. Rather than fight the model into flatter text (a real list is often
 * the right format there), render the small subset actually seen in
 * practice: **bold** spans and "* "/"- " bullet lines mixed in with plain
 * lines - instead of leaving literal asterisks on screen. Escapes
 * everything else first, so the result is safe to use with v-html.
 */
export function renderLiteMarkdown(text: string): string {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')

  const htmlParts: string[] = []
  let textBuffer: string[] = []
  let listBuffer: string[] = []

  function flushText() {
    if (textBuffer.length > 0) {
      htmlParts.push(textBuffer.map(renderInline).join('<br>'))
      textBuffer = []
    }
  }
  function flushList() {
    if (listBuffer.length > 0) {
      const items = listBuffer.map((l) => `<li>${renderInline(l)}</li>`).join('')
      htmlParts.push(`<ul class="list-disc ms-5 space-y-1">${items}</ul>`)
      listBuffer = []
    }
  }

  for (const line of lines) {
    const bulletMatch = /^[*-]\s+(.*)$/.exec(line)
    if (bulletMatch) {
      flushText()
      listBuffer.push(bulletMatch[1])
    } else {
      flushList()
      textBuffer.push(line)
    }
  }
  flushText()
  flushList()

  return htmlParts.join('')
}
