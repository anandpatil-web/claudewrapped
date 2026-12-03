/**
 * html-to-image can't always read cross-origin Google Fonts stylesheets. We fetch the CSS ourselves,
 * keep only the latin subsets, and inline each font file as a data URL so exported cards use the real type.
 * (Only public font files are fetched — no user data is involved.)
 */
let cache: Promise<string> | null = null

const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = rej; r.readAsDataURL(b) })

export function fontEmbedCSS(): Promise<string> {
  if (cache) return cache
  cache = (async () => {
    const link = document.querySelector<HTMLLinkElement>('link[href*="fonts.googleapis.com/css"]')
    const css = link ? await fetch(link.href).then((r) => r.text()) : ''
    const blocks = css.split('}').map((b) => b + '}').filter((b) => /\/\*\s*latin\s*\*\//.test(b))
    const out: string[] = []
    for (const block of blocks) {
      const m = block.match(/url\((https:[^)]+)\)/)
      if (!m) continue
      const data = await fetch(m[1]).then((r) => r.blob()).then(toDataUrl)
      out.push(block.replace(/\/\*[^*]*\*\//, '').replace(m[1], data))
    }
    // the self-hosted display face (Unbounded Bold)
    const unbounded = await fetch('/fonts/Unbounded-Bold.woff2').then((r) => r.blob()).then(toDataUrl)
    out.push(`@font-face { font-family: "Unbounded"; font-weight: 700; font-style: normal; src: url(${unbounded}) format("woff2"); }`)
    return out.join('\n')
  })().catch(() => { cache = null; return '' })
  return cache
}
