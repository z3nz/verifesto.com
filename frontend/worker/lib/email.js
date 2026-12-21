// Sends email through a provider chosen by configuration, so the provider can
// change without touching the rest of the API.
//   RESEND_API_KEY set  -> Resend (https://resend.com), free up to 3,000 a month
//   nothing set         -> not sent; callers record the email as 'off'
export function createMailer(env, fetchImpl = fetch) {
  if (env.RESEND_API_KEY) {
    return {
      enabled: true,
      async send({ to, subject, html, text, replyTo }) {
        const res = await fetchImpl('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: Array.isArray(to) ? to : [to],
            subject,
            html,
            text,
            ...(replyTo ? { reply_to: replyTo } : {}),
          }),
        })
        if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`)
      },
    }
  }
  return {
    enabled: false,
    async send() {
      throw new Error('No email provider is configured.')
    },
  }
}
