// The two emails sent for a new inquiry: a notification to the studio and a
// confirmation to the person who wrote in. Same wording as the old Django
// templates, in the site's colors.
export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

function layout(title, inner) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#faf9f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a2e;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf9f6;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e2db;border-radius:14px;">
<tr><td style="background:#1a1a2e;border-radius:14px 14px 0 0;padding:28px 32px;">
<p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#d4a52a;font-weight:600;">Verifesto Studios</p>
<h1 style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:24px;color:#ffffff;">${escapeHtml(title)}</h1>
</td></tr>
<tr><td style="padding:28px 32px;font-size:15px;line-height:1.6;">${inner}</td></tr>
</table></td></tr></table></body></html>`
}

function row(label, value) {
  return `<tr><td style="padding:6px 16px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap;">${label}</td><td style="padding:6px 0;">${value}</td></tr>`
}

export function adminNotification(inquiry) {
  const e = escapeHtml
  const when = new Date(inquiry.created_at).toUTCString()
  const html = layout(
    'New inquiry received',
    `<p style="margin:0 0 16px;">A new inquiry came in on ${e(when)}. Reply to this email to answer ${e(inquiry.full_name)} directly.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;">
${row('Name', e(inquiry.full_name))}
${row('Email', `<a href="mailto:${e(inquiry.email)}" style="color:#2563eb;">${e(inquiry.email)}</a>`)}
${inquiry.phone ? row('Phone', e(inquiry.phone)) : ''}
${inquiry.company ? row('Company', e(inquiry.company)) : ''}
${row('NDA', inquiry.nda_requested ? 'Requested' : 'No')}
</table>
<p style="margin:20px 0 6px;color:#6b7280;">Their vision</p>
<p style="margin:0;white-space:pre-wrap;">${e(inquiry.vision)}</p>`,
  )
  const text = [
    `New inquiry, ${when}`,
    `Name: ${inquiry.full_name}`,
    `Email: ${inquiry.email}`,
    ...(inquiry.phone ? [`Phone: ${inquiry.phone}`] : []),
    ...(inquiry.company ? [`Company: ${inquiry.company}`] : []),
    `NDA: ${inquiry.nda_requested ? 'Requested' : 'No'}`,
    '',
    'Their vision:',
    inquiry.vision,
  ].join('\n')
  return { subject: `New Verifesto inquiry: ${inquiry.full_name}`, html, text }
}

export function clientConfirmation(inquiry) {
  const e = escapeHtml
  const nda = inquiry.nda_requested
    ? `<p style="margin:0 0 14px;">We noted that you'd like an NDA before going further, and we'll include one in our reply.</p>`
    : ''
  const html = layout(
    "We've received your vision",
    `<p style="margin:0 0 14px;">Hi ${e(inquiry.full_name)},</p>
<p style="margin:0 0 14px;">Thank you for reaching out. We've received your inquiry and we're looking forward to learning more about what you're building.</p>
<p style="margin:0 0 14px;">We'll read your vision and get back to you within 1 to 2 business days.</p>
${nda}
<p style="margin:0 0 24px;">If you have any questions in the meantime, just reply to this email.</p>
<p style="margin:0;">With care,<br>Verifesto Studios</p>
<p style="margin:28px 0 0;font-size:12px;color:#6b7280;">You're receiving this because you sent us an inquiry at verifesto.com.</p>`,
  )
  const text = [
    `Hi ${inquiry.full_name},`,
    '',
    "Thank you for reaching out. We've received your inquiry and we're looking forward to learning more about what you're building.",
    '',
    "We'll read your vision and get back to you within 1 to 2 business days.",
    ...(inquiry.nda_requested ? ['', "We noted that you'd like an NDA before going further, and we'll include one in our reply."] : []),
    '',
    'If you have any questions in the meantime, just reply to this email.',
    '',
    'With care,',
    'Verifesto Studios',
  ].join('\n')
  return { subject: "We've received your vision | Verifesto Studios", html, text }
}
