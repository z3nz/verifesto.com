// pnpm shots [slug...]
// Refreshes portfolio images from each project's `shots` front matter:
//   shots:
//     web: https://example.com     -> desktop.webp (1440x900), phone.webp (390x844 @2x)
//     web:                         -> or several pages, each with a name suffix
//       - { url: https://example.com/a, name: a }   -> desktop-a.webp, phone-a.webp
//       - { url: …, name: search, fill: { selector: input, text: "words" } }  types first
//     files:                       -> local images (e.g. App Store screenshots), resized
//       - { from: ~/Projects/x/shot.png, to: app-home.webp }
// Also renders the 1200x630 Open Graph images in public/og/.
import { mkdirSync, existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { ROOT, projectFiles, rawFrontMatter } from '../build/content.js'

const PUBLIC = join(ROOT, 'public')
const only = process.argv.slice(2)
const expand = (p) => p.replace(/^~(?=\/)/, homedir())

// `name` is a suffix: '' gives desktop.webp and phone.webp, 'chapter' gives
// desktop-chapter.webp and phone-chapter.webp.
async function capture(browser, url, outDir, name = '', fill = null) {
  const suffix = name ? `-${name}` : ''
  const shots = [
    { file: `desktop${suffix}.webp`, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    { file: `phone${suffix}.webp`, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ]
  for (const { file, ...options } of shots) {
    const context = await browser.newContext({ ...options, reducedMotion: 'reduce', colorScheme: 'light' })
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'networkidle' })
    if (fill) {
      // e.g. type a search, to show results
      await page.locator(fill.selector).first().click()
      await page.locator(fill.selector).first().pressSequentially(fill.text, { delay: 40 })
      await page.waitForTimeout(fill.wait ?? 1500)
    }
    await page.waitForTimeout(1000)
    const png = await page.screenshot()
    await sharp(png).webp({ quality: 82 }).toFile(join(outDir, file))
    console.log(`  ${url} -> ${file}`)
    await context.close()
  }
}

async function copyFile({ from, to, width = 780 }, outDir) {
  const src = expand(from)
  if (!existsSync(src)) throw new Error(`not found: ${src}`)
  await sharp(src).resize({ width, withoutEnlargement: true }).webp({ quality: 84 }).toFile(join(outDir, to))
  console.log(`  ${from} -> ${to}`)
}

function ogHtml({ name, pitch, image, kind = 'phone' }) {
  return `<!DOCTYPE html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400&family=Inter:wght@500;600&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; background: #1a1a2e; color: #fff; font-family: Inter, sans-serif;
         display: flex; align-items: center; padding: 0 72px; gap: 56px; overflow: hidden;
         background-image: radial-gradient(ellipse at 30% 40%, rgba(37,99,235,.18), transparent 60%); }
  .text { flex: 1; }
  .mark { font-size: 15px; font-weight: 600; letter-spacing: .22em; color: #b8860b; text-transform: uppercase; }
  .rule { width: 40px; height: 1px; background: #b8860b; opacity: .6; margin: 28px 0; }
  h1 { font-family: Fraunces, serif; font-weight: 300; font-size: ${name.length > 14 ? 72 : 88}px; line-height: 1.02; letter-spacing: -.03em; }
  p { font-size: 26px; line-height: 1.4; color: rgba(255,255,255,.72); margin-top: 22px; max-width: 620px; }
  .img { width: 380px; height: 520px; border-radius: 28px; overflow: hidden; flex: none;
         border: 1px solid rgba(255,255,255,.12); box-shadow: 0 30px 80px rgba(0,0,0,.45); }
  .img img { width: 100%; height: 100%; object-fit: cover; object-position: top left; }
  .img.desktop { width: 640px; height: 400px; border-radius: 16px; margin-right: -180px; }
  body.wide .text { max-width: 560px; }
</style></head><body class="${kind === 'desktop' ? 'wide' : ''}">
  <div class="text"><div class="mark">Verifesto Studios</div><div class="rule"></div>
    <h1>${name}</h1>${pitch ? `<p>${pitch}</p>` : ''}</div>
  ${image ? `<div class="img ${kind}"><img src="${image}"></div>` : ''}
</body></html>`
}

async function og(browser, file, data) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(ogHtml(data), { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: file })
  await page.close()
  console.log(`  og -> ${file.replace(PUBLIC, 'public')}`)
}

const browser = await chromium.launch()
mkdirSync(join(PUBLIC, 'og'), { recursive: true })
try {
  for (const file of projectFiles()) {
    const fm = rawFrontMatter(file)
    if (only.length && !only.includes(fm.slug)) continue
    console.log(fm.slug)
    const outDir = join(PUBLIC, 'portfolio', fm.slug)
    mkdirSync(outDir, { recursive: true })
    const pages = typeof fm.shots?.web === 'string' ? [{ url: fm.shots.web }] : (fm.shots?.web ?? [])
    for (const { url, name, fill } of pages) await capture(browser, url, outDir, name, fill)
    for (const f of fm.shots?.files ?? []) await copyFile(f, outDir)
    const ogImage = fm.og_image ?? fm.cover?.src
    const ogKind = fm.og_image ? 'desktop' : (fm.cover?.kind ?? 'desktop')
    await og(browser, join(PUBLIC, 'og', `${fm.slug}.png`), {
      name: fm.name,
      pitch: fm.pitch,
      kind: ogKind,
      image: ogImage ? `data:image/webp;base64,${readFileSync(join(PUBLIC, ogImage)).toString('base64')}` : null,
    })
  }
  if (!only.length) {
    await og(browser, join(PUBLIC, 'og', 'verifesto.png'), {
      name: 'Websites and apps, built with care.',
      pitch: 'verifesto.com',
    })
  }
} finally {
  await browser.close()
}
