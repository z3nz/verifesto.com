import { test, expect } from './fixtures.js'

test.describe('portal with the API down', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/**', (route) => route.abort('connectionrefused'))
  })

  test('login page renders and says the portal is unavailable', async ({ page }) => {
    await page.goto('/portal/login')
    await expect(page.getByRole('heading', { name: 'Client Portal' })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('temporarily unavailable')
  })

  test('protected pages send you to login instead of going blank', async ({ page }) => {
    await page.goto('/portal')
    await expect(page).toHaveURL(/\/portal\/login\?redirect=(%2F|\/)portal$/)
    await expect(page.getByRole('heading', { name: 'Client Portal' })).toBeVisible()
  })
})

test('portal with no API deployed (HTML fallback) still renders', async ({ page }) => {
  // No route override: vite preview answers /api/* with index.html.
  await page.goto('/portal/login')
  await expect(page.getByRole('heading', { name: 'Client Portal' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('temporarily unavailable')
})
