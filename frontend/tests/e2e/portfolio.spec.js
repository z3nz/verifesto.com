import { test, expect } from './fixtures.js'
import { loadProjects } from '../../build/content.js'

process.env.SHOW_DRAFTS = '1'
const projects = await loadProjects()

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort('connectionrefused'))
})

test('/portfolio lists every project', async ({ page, consoleErrors }) => {
  await page.goto('/portfolio')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const p of projects) {
    await expect(page.getByRole('heading', { level: 2, name: p.name })).toBeVisible()
  }
  await expect(page.locator('article.project-card')).toHaveCount(projects.length)
  expect(consoleErrors).toEqual([])
})

for (const p of projects) {
  test(`/portfolio/${p.slug} renders with screenshots and a live link`, async ({ page, consoleErrors }) => {
    await page.goto(`/portfolio/${p.slug}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.name)
    await expect(page).toHaveTitle(`${p.name} · Verifesto Studios`)

    const shots = page.getByRole('region', { name: `${p.name} screenshots` }).locator('img')
    expect(await shots.count()).toBeGreaterThanOrEqual(2)
    // the first images are loaded eagerly and must not be broken
    await expect(shots.first()).toHaveJSProperty('complete', true)
    expect(await shots.first().evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)

    await expect(page.getByRole('link', { name: p.links.primary.label })).toHaveAttribute('href', p.links.primary.url)
    expect(consoleErrors).toEqual([])
  })

  test(`/portfolio/${p.slug} has its own link preview tags without JavaScript`, async ({ request }) => {
    const html = await (await request.get(`/portfolio/${p.slug}`)).text()
    expect(html).toContain(`<title>${p.name} · Verifesto Studios</title>`)
    expect(html).toContain(`og:image" content="https://verifesto.com/og/${p.slug}.png"`)
  })
}

test('an unknown project goes back to the portfolio', async ({ page }) => {
  await page.goto('/portfolio/no-such-project')
  await expect(page).toHaveURL(/\/portfolio$/)
})

test('the home page links to the portfolio', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'See our work' }).click()
  await expect(page).toHaveURL(/\/portfolio$/)
})
