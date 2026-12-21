// The lead demo portal end to end, through the real Worker (wrangler dev,
// fresh local D1 and R2): admin API -> sign in -> concepts -> demo -> remove.
import { test, expect } from './fixtures.js'

const ADMIN = { Authorization: 'Bearer e2e-admin-token' }
const DEMO_A = {
  'index.html': `<!doctype html><title>A</title><link rel="stylesheet" href="style.css"><h1>Joe's Diner</h1><a href="about/">About us</a>
<script>try { document.body.dataset.cookie = String(document.cookie) } catch (e) { document.body.dataset.cookie = 'blocked: ' + e.name }</script>`,
  'style.css': 'h1 { color: rgb(139, 46, 22) }',
  'about/index.html': '<!doctype html><h1>About Joe</h1>',
  'cover.png': Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
}
const DEMO_B = { 'index.html': '<!doctype html><h1>Joe’s Diner, modern</h1>' }

async function makeLead(request, email) {
  const res = await request.post('/api/admin/leads/', { headers: ADMIN, data: { business_name: "Joe's Diner", email, email_source: 'test', town: 'Salem' } })
  expect(res.status()).toBe(201)
  const { lead, password } = await res.json()
  expect(password).toMatch(/^[a-z]+-[a-z]+-[a-z]+-[a-z]+$/)
  const demos = []
  for (const [name, files] of [['Concept A: warm and classic', DEMO_A], ['Concept B: modern', DEMO_B]]) {
    const demo = await (await request.post(`/api/admin/leads/${lead.id}/demos/`, { headers: ADMIN, data: { name, description: 'One line.', cover_path: files['cover.png'] ? 'cover.png' : '' } })).json()
    for (const [path, body] of Object.entries(files)) {
      expect((await request.put(`/api/admin/demos/${demo.id}/files/${path}`, { headers: ADMIN, data: Buffer.from(body) })).status()).toBe(201)
    }
    expect((await request.post(`/api/admin/demos/${demo.id}/publish/`, { headers: ADMIN, data: {} })).status()).toBe(200)
    demos.push(demo)
  }
  return { lead, password, demos }
}

async function signIn(page, email, password) {
  await page.goto('/portal/login')
  await page.getByLabel("Email or username").fill(email)
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('a lead signs in, sees both concepts, opens one in the sandbox, switches, and removes', async ({ page, request }) => {
  const email = `joe+${Date.now()}@example.com`
  const { demos, password } = await makeLead(request, email)
  await signIn(page, email.toUpperCase(), password)

  await expect(page).toHaveURL(/\/portal$/)
  await expect(page.getByRole('heading', { name: 'Your concepts' })).toBeVisible()
  await expect(page.locator('li.project-card')).toHaveCount(2)
  await expect(page.getByText("aren't affiliated with or endorsed by Joe's Diner")).toBeVisible()

  await page.getByRole('link', { name: 'View Concept A: warm and classic' }).click()
  await expect(page.getByText(/concept by Verifesto Studios for/)).toBeVisible()
  const frame = page.frameLocator('iframe.demo-frame')
  await expect(frame.getByRole('heading', { name: "Joe's Diner" })).toHaveCSS('color', 'rgb(139, 46, 22)')
  // The demo runs sandboxed: its scripts can't touch verifesto.com
  await expect(frame.locator('body')).toHaveAttribute('data-cookie', /^blocked/)
  await frame.getByRole('link', { name: 'About us' }).click()
  await expect(frame.getByRole('heading', { name: 'About Joe' })).toBeVisible()

  await page.getByRole('combobox', { name: 'Concept' }).selectOption({ label: 'Concept B: modern' })
  await expect(frame.getByRole('heading', { name: /modern/ })).toBeVisible()

  await page.getByRole('button', { name: /Remove/ }).click()
  await page.getByRole('radio', { name: /Only this concept/ }).check()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page).toHaveURL(/\/portal\?all=1$/)
  await expect(page.locator('li.project-card')).toHaveCount(1)

  // One concept left: /portal opens it straight away
  await page.goto('/portal')
  await expect(page).toHaveURL(new RegExp(`/portal/demo/${demos[0].id}$`))

  await page.getByRole('button', { name: /Remove/ }).click()
  await page.getByRole('radio', { name: /Everything/ }).check()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Removed.')
  await page.goto('/portal')
  await expect(page).toHaveURL(/\/portal\/login/)

  const dnc = await (await request.get('/api/admin/do-not-contact/', { headers: ADMIN })).json()
  expect(dnc.map((r) => r.email)).toContain(email)
  const visits = await (await request.get('/api/admin/visits/', { headers: ADMIN })).json()
  expect(visits.filter((v) => v.email === email)).toEqual([]) // account and its log are gone
  await expect(request.post('/api/admin/leads/', { headers: ADMIN, data: { business_name: 'x', email } }).then((r) => r.status())).resolves.toBe(409)
})

test('demo files need a valid view link, and a lead never sees another lead’s demo', async ({ page, request }) => {
  const a = await makeLead(request, `a+${Date.now()}@example.com`)
  const b = await makeLead(request, `b+${Date.now()}@example.com`)
  await signIn(page, a.lead.email, a.password)
  await expect(page).toHaveURL(/\/portal$/)

  // Opening B's demo with A's session: not found
  const open = await page.request.post(`/api/portal/demos/${b.demos[0].id}/open/`, { headers: { origin: new URL(page.url()).origin } })
  expect(open.status()).toBe(404)
  expect((await page.request.get(`/api/portal/demos/${b.demos[0].id}/cover/`)).status()).toBe(404)

  // A valid view link for A's demo can't read outside it
  const { view_url } = await (await page.request.post(`/api/portal/demos/${a.demos[0].id}/open/`, { headers: { origin: new URL(page.url()).origin } })).json()
  const ok = await request.get(view_url)
  expect(ok.status()).toBe(200)
  expect(ok.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(ok.headers()['content-security-policy']).toBe("frame-ancestors 'self'")
  expect((await request.get(`${view_url}..%2F..%2F${b.demos[0].id}%2Findex.html`)).status()).toBe(404)
  expect((await request.get('/d/made-up-token/')).status()).toBe(404)

  // Admin API needs the token
  expect((await request.get('/api/admin/leads/')).status()).toBe(401)
  expect((await request.get('/api/admin/leads/', { headers: { Authorization: 'Bearer wrong' } })).status()).toBe(401)
})

test('an expired demo says so, and offers a reply', async ({ page, request }) => {
  const a = await makeLead(request, `x+${Date.now()}@example.com`)
  // Make concept A expire in under a second
  await request.post(`/api/admin/demos/${a.demos[0].id}/extend/`, { headers: ADMIN, data: { days: 0.00001 } })
  await page.waitForTimeout(1500)
  await signIn(page, a.lead.email, a.password)
  await expect(page.getByText('This demo has expired.')).toBeVisible()
  await page.goto(`/portal/demo/${a.demos[0].id}`)
  await expect(page.getByRole('heading', { name: 'This demo has expired.' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: 'Reply to Adam' })).toHaveAttribute('href', /^mailto:adam@verifesto\.com\?subject=About%20the%20concept%20for%20Joe/)
})

test('a lead reached on Facebook signs in with a username, and is found by Paloma’s ref', async ({ page, request }) => {
  const slug = `pats-pizza-${Date.now()}`
  const res = await request.post('/api/admin/leads/', {
    headers: ADMIN,
    data: { business_name: "Pat's Pizza", username: slug, ref: slug, facebook: `https://facebook.com/${slug}`, town: 'Auburn' },
  })
  expect(res.status()).toBe(201)
  const { lead, password } = await res.json()
  expect(lead.email).toBeNull()

  const demo = await (await request.post(`/api/admin/leads/${lead.id}/demos/`, { headers: ADMIN, data: { name: 'Concept A' } })).json()
  await request.put(`/api/admin/demos/${demo.id}/files/index.html`, { headers: ADMIN, data: Buffer.from('<h1>Version one</h1>') })
  await request.post(`/api/admin/demos/${demo.id}/publish/`, { headers: ADMIN, data: {} })

  const found = await (await request.get(`/api/admin/leads/?ref=${slug}`, { headers: ADMIN })).json()
  expect(found.map((l) => l.id)).toEqual([lead.id])

  await page.goto('/portal/login')
  await page.getByLabel('Email or username').fill(slug.toUpperCase())
  await page.locator('#password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  const frame = page.frameLocator('iframe.demo-frame')
  await expect(frame.getByRole('heading', { name: 'Version one' })).toBeVisible()

  // Re-publish: same demo id (so the same link), new files and name
  expect((await request.delete(`/api/admin/demos/${demo.id}/files/`, { headers: ADMIN })).status()).toBe(204)
  await request.put(`/api/admin/demos/${demo.id}/files/index.html`, { headers: ADMIN, data: Buffer.from('<h1>Version two</h1>') })
  await request.patch(`/api/admin/demos/${demo.id}/`, { headers: ADMIN, data: { name: 'Concept A, revised' } })
  await request.post(`/api/admin/demos/${demo.id}/publish/`, { headers: ADMIN, data: {} })
  await page.reload()
  await expect(frame.getByRole('heading', { name: 'Version two' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/portal/demo/${demo.id}$`))

  // Removing everything lists them by Facebook page and ref, and blocks a new account
  await page.getByRole('button', { name: /Remove/ }).click()
  await page.getByRole('radio', { name: /Everything/ }).check()
  await page.getByRole('button', { name: 'Remove', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Removed.')
  const dnc = await (await request.get('/api/admin/do-not-contact/', { headers: ADMIN })).json()
  expect(dnc.find((r) => r.ref === slug)).toMatchObject({ facebook: `https://facebook.com/${slug}`, email: null })
  const again = await request.post('/api/admin/leads/', { headers: ADMIN, data: { business_name: "Pat's Pizza", username: `${slug}-2`, facebook: `https://facebook.com/${slug}` } })
  expect(again.status()).toBe(409)
  expect((await again.json()).do_not_contact).toBe(true)
})

test('Paloma can add to the do-not-contact list by ref, and adding twice is harmless', async ({ request }) => {
  const ref = `lb-electrical-${Date.now()}`
  const first = await request.post('/api/admin/do-not-contact/', { headers: ADMIN, data: { ref, business_name: 'LB Electrical', reason: 'asked not to be contacted' } })
  expect(first.status()).toBe(201)
  const second = await request.post('/api/admin/do-not-contact/', { headers: ADMIN, data: { ref, business_name: 'LB Electrical' } })
  expect(second.status()).toBe(200)
  const blocked = await request.post('/api/admin/leads/', { headers: ADMIN, data: { business_name: 'LB Electrical', username: ref, ref } })
  expect(blocked.status()).toBe(409)
})
