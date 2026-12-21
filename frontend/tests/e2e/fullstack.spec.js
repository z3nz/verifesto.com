import { execFileSync } from 'node:child_process'
import { test, expect } from './fixtures.js'

function inquiriesFor(email) {
  const out = execFileSync('pnpm', ['exec', 'wrangler', 'd1', 'execute', 'verifesto', '--local', '--persist-to', '.wrangler/e2e', '--json',
    '--command', `select * from inquiries where email = '${email}'`], { encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } })
  return JSON.parse(out)[0].results
}

test('the storybook form saves an inquiry and shows the confirmation', async ({ page, consoleErrors }) => {
  const email = `ada+${Date.now()}@example.com`
  await page.goto('/')
  await page.getByRole('button', { name: 'Begin Your Story' }).click()
  await page.getByRole('button', { name: 'Turn the page' }).click()
  await page.locator('#fullName').fill('Ada Baker')
  await page.locator('#email').fill(email)
  await page.locator('#company').fill('Ada & Co')
  await page.getByRole('button', { name: 'Next chapter' }).click()
  await page.getByLabel('Your vision').fill('We bake bread. Our site is slow. We want online orders.')
  await page.getByRole('button', { name: 'Review my story' }).click()
  await page.getByRole('button', { name: /Submit/ }).click()

  await expect(page.getByRole('link', { name: 'Email my story to Verifesto' })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/Your story\s*has begun/)
  await expect.poll(() => inquiriesFor(email).length).toBe(1)
  const [row] = inquiriesFor(email)
  expect(row).toMatchObject({ full_name: 'Ada Baker', company: 'Ada & Co', nda_requested: 0 })
  // No email provider in tests: recorded as off, never blocking the form
  await expect.poll(() => inquiriesFor(email)[0].notify_status).toBe('off')
  expect(consoleErrors).toEqual([])
})

test('the API rejects a bad inquiry with field errors', async ({ request }) => {
  const res = await request.post('/api/intake/submit/', { data: { full_name: 'A', email: 'x', vision: 'Hi.' } })
  expect(res.status()).toBe(400)
  const body = await res.json()
  expect(Object.keys(body.errors).sort()).toEqual(['email', 'full_name', 'vision'])
  expect(res.headers()['x-robots-tag']).toBe('noindex, nofollow')
})
