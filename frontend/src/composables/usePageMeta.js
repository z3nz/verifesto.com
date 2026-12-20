import { watchEffect, toValue } from 'vue'
import { SITE } from '../content/site.js'

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

// Keeps <title>, description and Open Graph tags in step with the page.
// The build writes the same tags into static HTML for link previews.
export function usePageMeta(meta) {
  watchEffect(() => {
    const m = toValue(meta)
    if (!m) return
    document.title = m.title
    setMeta('name', 'description', m.description)
    setMeta('property', 'og:title', m.title)
    setMeta('property', 'og:description', m.description)
    setMeta('property', 'og:image', SITE.url + (m.image || SITE.image))
  })
}
