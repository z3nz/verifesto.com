// Sends email from the studio's Google Workspace account over SMTP.
//   SMTP_PASSWORD set (a Google app password for SMTP_USER) -> sent
//   not set                                                 -> not sent; callers record 'off'
import { sendSmtp } from './smtp.js'

export function createMailer(env, connect) {
  if (env.SMTP_PASSWORD && env.SMTP_USER) {
    return {
      enabled: true,
      send: (message) =>
        sendSmtp(
          {
            host: env.SMTP_HOST || 'smtp.gmail.com',
            port: Number(env.SMTP_PORT || 465),
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
            from: env.EMAIL_FROM || env.SMTP_USER,
            ...message,
          },
          connect,
        ),
    }
  }
  return {
    enabled: false,
    async send() {
      throw new Error('Email is not set up (SMTP_PASSWORD missing).')
    },
  }
}
