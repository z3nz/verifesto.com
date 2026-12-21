import { test, expect } from './fixtures.js'

// Public pages must render with no API at all. Every /api request fails here.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort('connectionrefused'))
})

const PUBLIC_PAGES = [
  { path: '/', heading: /Verifesto\s*Studios/ },
  { path: '/privacy', heading: 'Privacy' },
  { path: '/portfolio', heading: /live and in use/ },
]

for (const { path, heading } of PUBLIC_PAGES) {
  test(`${path} renders without the API and with no console errors`, async ({ page, consoleErrors }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page.locator('#app')).not.toBeEmpty()
    expect(consoleErrors).toEqual([])
  })
}

test('unknown paths fall back to the home page', async ({ page }) => {
  await page.goto('/no-such-page')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Verifesto\s*Studios/)
})

test('a failed intake submission offers a prefilled email', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Begin Your Story' }).click()
  await page.getByRole('button', { name: 'Turn the page' }).click()
  await page.locator('#fullName').fill('Ada Baker')
  await page.locator('#email').fill('ada@example.com')
  await page.getByRole('button', { name: 'Next chapter' }).click()
  await page.getByLabel('Your vision').fill('We bake bread. Our site is slow. We want online orders.')
  await page.getByRole('button', { name: 'Review my story' }).click()
  await page.getByRole('button', { name: /Submit/ }).click()

  await expect(page.getByRole('alert')).toContainText('by email')
  const link = page.getByRole('link', { name: 'Email my story to Verifesto' })
  await expect(link).toHaveAttribute('href', /^mailto:adam@verifesto\.com\?subject=Project%20inquiry%20from%20Ada%20Baker/)
  await expect(link).toHaveAttribute('href', /online%20orders/)
})

test('the footer links to the privacy page, which has its own link preview tags', async ({ page, request }) => {
  await page.goto('/portfolio')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click()
  await expect(page).toHaveURL(/\/privacy$/)
  await expect(page).toHaveTitle('Privacy · Verifesto Studios')
  const html = await (await request.get('/privacy')).text()
  expect(html).toContain('<title>Privacy · Verifesto Studios</title>')
})
