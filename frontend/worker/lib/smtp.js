// A minimal SMTP client for Workers, enough to send mail through Google
// Workspace (smtp.gmail.com:465, implicit TLS) with an app password.
// Workers block port 25 only; 465 works through cloudflare:sockets.

// UTF-8 -> base64, in chunks so long messages don't overflow the stack.
function b64(s) {
  const bytes = new TextEncoder().encode(s)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

// Base64 wrapped at 76 characters, as MIME requires.
function b64Lines(s) {
  return b64(s).replace(/.{1,76}/g, '$&\r\n').trimEnd()
}

// Headers must be ASCII: encode anything else (RFC 2047).
export function encodeHeader(value) {
  return /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${b64(value)}?=`
}

// "Name <a@b.co>" -> { name, address }
export function parseAddress(value) {
  const m = String(value).match(/^\s*(.*?)\s*<([^>]+)>\s*$/)
  return m ? { name: m[1].replace(/^"|"$/g, ''), address: m[2] } : { name: '', address: String(value).trim() }
}

function formatAddress({ name, address }) {
  if (!name) return address
  const display = /^[\x20-\x7e]*$/.test(name) ? `"${name.replace(/["\\]/g, '')}"` : encodeHeader(name)
  return `${display} <${address}>`
}

function clean(s) {
  // No CR/LF in headers: stops header injection from user input.
  return String(s ?? '').replace(/[\r\n]+/g, ' ')
}

export function buildMessage({ from, to, replyTo, subject, text, html, date = new Date(), messageId }) {
  const sender = parseAddress(from)
  const boundary = `vs-${crypto.randomUUID()}`
  const domain = sender.address.split('@')[1] || 'localhost'
  const headers = [
    `From: ${formatAddress({ ...sender, name: clean(sender.name) })}`,
    `To: ${to.map((t) => clean(t)).join(', ')}`,
    ...(replyTo ? [`Reply-To: ${clean(replyTo)}`] : []),
    `Subject: ${encodeHeader(clean(subject))}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${messageId || crypto.randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ]
  const part = (type, body) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=UTF-8`,
    'Content-Transfer-Encoding: base64',
    '',
    b64Lines(body),
  ]
  return [...headers, '', ...part('text/plain', text || ''), ...part('text/html', html || ''), `--${boundary}--`, ''].join('\r\n')
}

// Reads SMTP replies line by line ("250-..." continues, "250 ..." ends).
function replyReader(readable) {
  const reader = readable.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  return async function read() {
    const lines = []
    for (;;) {
      let nl
      while ((nl = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, nl)
        buffer = buffer.slice(nl + 2)
        lines.push(line)
        if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) return { code: Number(line.slice(0, 3)), lines }
      }
      const { value, done } = await reader.read()
      if (done) throw new Error(`SMTP connection closed${lines.length ? `: ${lines.join(' | ')}` : ''}`)
      buffer += decoder.decode(value, { stream: true })
    }
  }
}

export async function sendSmtp({ host, port = 465, user, pass, from, to, replyTo, subject, text, html }, connect) {
  if (!connect) ({ connect } = await import('cloudflare:sockets'))
  const recipients = Array.isArray(to) ? to : [to]
  const socket = connect({ hostname: host, port }, { secureTransport: 'on', allowHalfOpen: false })
  const writer = socket.writable.getWriter()
  const read = replyReader(socket.readable)
  const encoder = new TextEncoder()

  async function expect(codes, step) {
    const reply = await read()
    if (!codes.includes(reply.code)) throw new Error(`SMTP ${step} failed: ${reply.lines.join(' | ')}`)
    return reply
  }
  async function command(line, codes, step) {
    await writer.write(encoder.encode(`${line}\r\n`))
    return expect(codes, step)
  }

  try {
    await expect([220], 'greeting')
    await command('EHLO verifesto.com', [250], 'EHLO')
    await command(`AUTH PLAIN ${b64(`\0${user}\0${pass}`)}`, [235], 'AUTH')
    await command(`MAIL FROM:<${parseAddress(from).address}>`, [250], 'MAIL FROM')
    for (const r of recipients) await command(`RCPT TO:<${parseAddress(r).address}>`, [250, 251], 'RCPT TO')
    await command('DATA', [354], 'DATA')
    // Dot-stuffing: a line starting with "." gets another one.
    const body = buildMessage({ from, to: recipients, replyTo, subject, text, html }).replace(/\r\n\./g, '\r\n..')
    await command(`${body}\r\n.`, [250], 'message')
    await command('QUIT', [221], 'QUIT').catch(() => {})
  } finally {
    try { await socket.close() } catch {}
  }
}
