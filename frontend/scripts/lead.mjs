#!/usr/bin/env node
// pnpm lead <command> — manage lead accounts and demos through the admin API.
//
//   create   --business "Joe's Diner" (--email joe@example.com | --username joes-diner) --source "joesdiner.com contact page"
//            --town "Salem, MA" --demo ./demos/joes-a --name "Concept A: warm and classic"
//            --description "One line" [--demo … --name … --description …]
//   add-demo <lead id or email> --demo ./folder --name "…" [--description "…"]
//   list                          leads, their demos and last visit
//   visits    [--since ISO]       sign-ins and demos opened (default: last 24 hours)
//   inquiries [--since ISO]       project inquiries from the home page form
//   extend    <demo id> [--days 30]
//   reset-password <lead id>
//   delete    <lead id> --yes     a mistake or test: no do-not-contact entry
//   dnc       [--add --email … --business … --reason …]
//
// Every command takes --json for machine-readable output (for Paloma).
// The admin token is read from VERIFESTO_ADMIN_TOKEN or ~/.config/verifesto/admin-token,
// never from the repo. VERIFESTO_API overrides the site (default https://verifesto.com).
import { parseArgs } from 'node:util'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { homedir } from 'node:os'
import { pathToFileURL } from 'node:url'

const API = (process.env.VERIFESTO_API || 'https://verifesto.com').replace(/\/$/, '')
const TOKEN_FILE = join(homedir(), '.config/verifesto/admin-token')

function token() {
  if (process.env.VERIFESTO_ADMIN_TOKEN) return process.env.VERIFESTO_ADMIN_TOKEN.trim()
  if (existsSync(TOKEN_FILE)) return readFileSync(TOKEN_FILE, 'utf8').trim()
  fail(`No admin token. Put it in ${TOKEN_FILE} or VERIFESTO_ADMIN_TOKEN.`)
}

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

async function api(method, path, body, headers = {}) {
  const isRaw = body instanceof Uint8Array || body instanceof Buffer
  const res = await fetch(`${API}/api/admin${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : isRaw ? body : JSON.stringify(body),
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) fail(`${method} ${path}: ${data?.detail || res.status}`)
  return data
}

function filesIn(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') || name === 'node_modules') continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...filesIn(full))
    else out.push(full)
  }
  return out
}

// A cover screenshot of the demo's index.html, if the folder has no cover.*
async function makeCover(dir) {
  const { chromium } = await import('@playwright/test')
  const sharp = (await import('sharp')).default
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
    await page.goto(pathToFileURL(join(dir, 'index.html')).href, { waitUntil: 'networkidle' }).catch(() => {})
    await page.waitForTimeout(800)
    return await sharp(await page.screenshot()).resize({ width: 960 }).webp({ quality: 80 }).toBuffer()
  } finally {
    await browser.close()
  }
}

async function uploadDemo(leadId, { folder, name, description }, quiet) {
  const dir = resolve(folder)
  if (!existsSync(join(dir, 'index.html'))) fail(`${folder} has no index.html.`)
  const files = filesIn(dir)
  let cover = files.map((f) => relative(dir, f)).find((f) => /^cover\.(webp|png|jpe?g)$/i.test(f))
  let coverBytes = null
  if (!cover) {
    if (!quiet) console.log('  making a cover screenshot…')
    coverBytes = await makeCover(dir)
    cover = '_cover.webp'
  }
  const demo = await api('POST', `/leads/${leadId}/demos/`, { name, description: description || '', cover_path: cover })
  for (const file of files) {
    const path = relative(dir, file).split(sep).join('/')
    await api('PUT', `/demos/${demo.id}/files/${path.split('/').map(encodeURIComponent).join('/')}`, readFileSync(file))
  }
  if (coverBytes) await api('PUT', `/demos/${demo.id}/files/${cover}`, coverBytes, { 'Content-Type': 'image/webp' })
  const live = await api('POST', `/demos/${demo.id}/publish/`, {})
  if (!quiet) console.log(`  ✓ ${name}: ${files.length} files, expires ${live.expires_at.slice(0, 10)} (demo ${demo.id})`)
  return live
}

function demosFrom(values) {
  const folders = values.demo || []
  const names = values.name || []
  const descriptions = values.description || []
  if (!folders.length) fail('Give at least one --demo folder.')
  if (names.length !== folders.length) fail('Give one --name for each --demo, in the same order.')
  return folders.map((folder, i) => ({ folder, name: names[i], description: descriptions[i] }))
}

async function findLead(ref) {
  const leads = await api('GET', '/leads/')
  const r = String(ref).toLowerCase()
  const lead = leads.find((l) => String(l.id) === r || l.email === r || l.username === r || l.ref === ref)
  if (!lead) fail(`No lead ${ref}.`)
  return lead
}

const [command, ...rest] = process.argv.slice(2)
const { values, positionals } = parseArgs({
  args: rest,
  allowPositionals: true,
  options: {
    business: { type: 'string' }, email: { type: 'string' }, username: { type: 'string' }, ref: { type: 'string' }, facebook: { type: 'string' },
    source: { type: 'string' }, town: { type: 'string' },
    demo: { type: 'string', multiple: true }, name: { type: 'string', multiple: true }, description: { type: 'string', multiple: true },
    since: { type: 'string' }, days: { type: 'string' }, json: { type: 'boolean' }, yes: { type: 'boolean' },
    add: { type: 'boolean' }, reason: { type: 'string' },
  },
})
const out = (data, human) => (values.json ? console.log(JSON.stringify(data, null, 2)) : human(data))
const when = (iso) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })

switch (command) {
  case 'create': {
    if (!values.business || !(values.email || values.username)) fail('create needs --business and --email (or --username).')
    const demos = demosFrom(values)
    const { lead, password } = await api('POST', '/leads/', {
      business_name: values.business, email: values.email, username: values.username, ref: values.ref, facebook: values.facebook,
      email_source: values.source || '', town: values.town || '',
    })
    if (!values.json) console.log(`Created lead ${lead.id}: ${lead.business_name}`)
    const uploaded = []
    for (const d of demos) uploaded.push(await uploadDemo(lead.id, d, values.json))
    out({ lead, password, login_url: `${API}/portal/login`, demos: uploaded }, ({ lead, password }) => {
      console.log(`\nLogin for the email to ${lead.business_name}:`)
      console.log(`  ${API}/portal/login`)
      console.log(lead.email ? `  Email:    ${lead.email}` : `  Username: ${lead.username}`)
      console.log(`  Password: ${password}`)
      console.log('\nThe password is shown only now. `pnpm lead reset-password` makes a new one.')
    })
    break
  }
  case 'add-demo': {
    const lead = await findLead(positionals[0] ?? fail('add-demo needs a lead id or email.'))
    const uploaded = []
    for (const d of demosFrom(values)) uploaded.push(await uploadDemo(lead.id, d, values.json))
    out(uploaded, () => console.log(`Added to ${lead.business_name}. They see it next time they sign in.`))
    break
  }
  case 'list': {
    out(await api('GET', '/leads/'), (leads) => {
      if (!leads.length) return console.log('No leads yet.')
      for (const l of leads) {
        console.log(`${l.id}  ${l.business_name} <${l.email || `username ${l.username}`}>${l.ref ? `  [${l.ref}]` : ''}  ${l.town}  last visit: ${l.last_visit ? when(l.last_visit) : 'never'}`)
        for (const d of l.demos) console.log(`     ${d.id}  ${d.name}  [${d.status}${d.expires_at ? `, expires ${d.expires_at.slice(0, 10)}` : ''}]`)
      }
    })
    break
  }
  case 'visits': {
    const q = values.since ? `?since=${encodeURIComponent(values.since)}` : ''
    out(await api('GET', `/visits/${q}`), (visits) => {
      if (!visits.length) return console.log('No visits in that time.')
      for (const v of visits) console.log(`${when(v.at)}  ${v.business_name}  ${v.kind === 'login' ? 'signed in' : `opened ${v.demo_name || 'a removed demo'}`}`)
    })
    break
  }
  case 'inquiries': {
    const q = values.since ? `?since=${encodeURIComponent(values.since)}` : ''
    out(await api('GET', `/inquiries/${q}`), (rows) => {
      if (!rows.length) return console.log('No inquiries in that time.')
      for (const r of rows) console.log(`${when(r.created_at)}  ${r.full_name} <${r.email}>${r.company ? `, ${r.company}` : ''}\n  ${r.vision.replace(/\s+/g, ' ').slice(0, 160)}`)
    })
    break
  }
  case 'extend': {
    const id = positionals[0] ?? fail('extend needs a demo id.')
    out(await api('POST', `/demos/${id}/extend/`, { days: Number(values.days || 30) }), (d) => console.log(`${d.name} now expires ${d.expires_at.slice(0, 10)}.`))
    break
  }
  case 'reset-password': {
    const lead = await findLead(positionals[0] ?? fail('reset-password needs a lead id or email.'))
    out(await api('POST', `/leads/${lead.id}/password/`), ({ password }) => console.log(`New password for ${lead.email}: ${password}`))
    break
  }
  case 'delete': {
    const lead = await findLead(positionals[0] ?? fail('delete needs a lead id or email.'))
    if (!values.yes) fail(`This deletes ${lead.business_name}, its demos and visits, without adding it to do-not-contact. Add --yes.`)
    await api('DELETE', `/leads/${lead.id}/`)
    out({ deleted: lead.id }, () => console.log(`Deleted ${lead.business_name}.`))
    break
  }
  case 'dnc': {
    if (values.add) {
      if (!values.email && !values.facebook && !values.ref) fail('dnc --add needs --email, --facebook or --ref.')
      out(await api('POST', '/do-not-contact/', { email: values.email, facebook: values.facebook, ref: values.ref, business_name: values.business || '', reason: values.reason || '' }),
        (r) => console.log(`Listed: ${r.business_name || r.email || r.facebook || r.ref}.`))
    } else {
      out(await api('GET', '/do-not-contact/'), (rows) => {
        if (!rows.length) return console.log('The do-not-contact list is empty.')
        for (const r of rows) console.log(`${r.added_at.slice(0, 10)}  ${r.business_name}  ${[r.email, r.facebook, r.ref].filter(Boolean).join('  ')}  ${r.reason}`)
      })
    }
    break
  }
  default:
    console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 22).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'))
}
