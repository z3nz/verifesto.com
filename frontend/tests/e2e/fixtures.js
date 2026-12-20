import { test as base, expect } from '@playwright/test'

// Collects console errors and uncaught exceptions for each page.
export const test = base.extend({
  consoleErrors: async ({ page }, use) => {
    const errors = []
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()) })
    page.on('pageerror', (err) => errors.push(err.message))
    await use(errors)
  },
})

export { expect }
