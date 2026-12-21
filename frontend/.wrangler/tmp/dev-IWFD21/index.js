var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/lib/http.js
var BASE_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff"
};
function json(data, status = 200, headers = {}) {
  return new Response(data === null ? null : JSON.stringify(data), {
    status,
    headers: { ...BASE_HEADERS, ...headers }
  });
}
__name(json, "json");
function error(status, detail, extra = {}) {
  return json({ detail, ...extra }, status);
}
__name(error, "error");
var HttpError = class extends Error {
  static {
    __name(this, "HttpError");
  }
  constructor(status, detail, extra = {}) {
    super(detail);
    this.status = status;
    this.extra = extra;
  }
};
async function readJson(request, maxBytes = 64 * 1024) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "Send JSON.");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "That is too long.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "That is not valid JSON.");
  }
}
__name(readJson, "readJson");
function checkOrigin(request, env) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const allowed = /* @__PURE__ */ new Set([new URL(request.url).origin, ...(env.EXTRA_ORIGINS || "").split(",").filter(Boolean)]);
  if (!allowed.has(origin)) throw new HttpError(403, "Not allowed from this site.");
}
__name(checkOrigin, "checkOrigin");

// worker/lib/email.js
function createMailer(env, fetchImpl = fetch) {
  if (env.RESEND_API_KEY) {
    return {
      enabled: true,
      async send({ to, subject, html, text, replyTo }) {
        const res = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: Array.isArray(to) ? to : [to],
            subject,
            html,
            text,
            ...replyTo ? { reply_to: replyTo } : {}
          })
        });
        if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
    };
  }
  return {
    enabled: false,
    async send() {
      throw new Error("No email provider is configured.");
    }
  };
}
__name(createMailer, "createMailer");

// worker/lib/inquiry-emails.js
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
__name(escapeHtml, "escapeHtml");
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
</table></td></tr></table></body></html>`;
}
__name(layout, "layout");
function row(label, value) {
  return `<tr><td style="padding:6px 16px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap;">${label}</td><td style="padding:6px 0;">${value}</td></tr>`;
}
__name(row, "row");
function adminNotification(inquiry) {
  const e = escapeHtml;
  const when = new Date(inquiry.created_at).toUTCString();
  const html = layout(
    "New inquiry received",
    `<p style="margin:0 0 16px;">A new inquiry came in on ${e(when)}. Reply to this email to answer ${e(inquiry.full_name)} directly.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;">
${row("Name", e(inquiry.full_name))}
${row("Email", `<a href="mailto:${e(inquiry.email)}" style="color:#2563eb;">${e(inquiry.email)}</a>`)}
${inquiry.phone ? row("Phone", e(inquiry.phone)) : ""}
${inquiry.company ? row("Company", e(inquiry.company)) : ""}
${row("NDA", inquiry.nda_requested ? "Requested" : "No")}
</table>
<p style="margin:20px 0 6px;color:#6b7280;">Their vision</p>
<p style="margin:0;white-space:pre-wrap;">${e(inquiry.vision)}</p>`
  );
  const text = [
    `New inquiry, ${when}`,
    `Name: ${inquiry.full_name}`,
    `Email: ${inquiry.email}`,
    ...inquiry.phone ? [`Phone: ${inquiry.phone}`] : [],
    ...inquiry.company ? [`Company: ${inquiry.company}`] : [],
    `NDA: ${inquiry.nda_requested ? "Requested" : "No"}`,
    "",
    "Their vision:",
    inquiry.vision
  ].join("\n");
  return { subject: `New Verifesto inquiry: ${inquiry.full_name}`, html, text };
}
__name(adminNotification, "adminNotification");
function clientConfirmation(inquiry) {
  const e = escapeHtml;
  const nda = inquiry.nda_requested ? `<p style="margin:0 0 14px;">We noted that you'd like an NDA before going further, and we'll include one in our reply.</p>` : "";
  const html = layout(
    "We've received your vision",
    `<p style="margin:0 0 14px;">Hi ${e(inquiry.full_name)},</p>
<p style="margin:0 0 14px;">Thank you for reaching out. We've received your inquiry and we're looking forward to learning more about what you're building.</p>
<p style="margin:0 0 14px;">We'll read your vision and get back to you within 1 to 2 business days.</p>
${nda}
<p style="margin:0 0 24px;">If you have any questions in the meantime, just reply to this email.</p>
<p style="margin:0;">With care,<br>Verifesto Studios</p>
<p style="margin:28px 0 0;font-size:12px;color:#6b7280;">You're receiving this because you sent us an inquiry at verifesto.com.</p>`
  );
  const text = [
    `Hi ${inquiry.full_name},`,
    "",
    "Thank you for reaching out. We've received your inquiry and we're looking forward to learning more about what you're building.",
    "",
    "We'll read your vision and get back to you within 1 to 2 business days.",
    ...inquiry.nda_requested ? ["", "We noted that you'd like an NDA before going further, and we'll include one in our reply."] : [],
    "",
    "If you have any questions in the meantime, just reply to this email.",
    "",
    "With care,",
    "Verifesto Studios"
  ].join("\n");
  return { subject: "We've received your vision | Verifesto Studios", html, text };
}
__name(clientConfirmation, "clientConfirmation");

// worker/api/intake.js
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function countSentences(text) {
  return (text.trim().match(/[.!?]+/g) || []).length;
}
__name(countSentences, "countSentences");
function validateInquiry(body) {
  const str = /* @__PURE__ */ __name((v) => typeof v === "string" ? v.trim() : "", "str");
  const data = {
    full_name: str(body?.full_name),
    email: str(body?.email).toLowerCase(),
    phone: str(body?.phone),
    company: str(body?.company),
    vision: str(body?.vision),
    nda_requested: body?.nda_requested === true
  };
  const errors = {};
  if (data.full_name.length < 2) errors.full_name = "Please enter your name (at least 2 characters).";
  else if (data.full_name.length > 200) errors.full_name = "Please keep your name under 200 characters.";
  if (!EMAIL_RE.test(data.email) || data.email.length > 254) errors.email = "Please enter a valid email address.";
  if (data.phone.length > 30) errors.phone = "Please keep the phone number under 30 characters.";
  if (data.company.length > 200) errors.company = "Please keep the company name under 200 characters.";
  if (!data.vision) errors.vision = "Please share your vision with us.";
  else if (countSentences(data.vision) < 3) errors.vision = "We'd love to hear a bit more: please write at least 3 sentences.";
  else if (data.vision.length > 1e4) errors.vision = "Please keep your vision under 10,000 characters.";
  return { data, errors };
}
__name(validateInquiry, "validateInquiry");
async function sendAndRecord(env, mailer, inquiry, column, message) {
  let status = "off";
  if (mailer.enabled) {
    try {
      await mailer.send(message);
      status = "sent";
    } catch (err) {
      console.error(`inquiry ${inquiry.id}: ${column} failed`, err);
      status = "failed";
    }
  }
  await env.DB.prepare(`UPDATE inquiries SET ${column} = ? WHERE id = ?`).bind(status, inquiry.id).run();
  return status;
}
__name(sendAndRecord, "sendAndRecord");
async function sendInquiryEmails(env, inquiry, mailer = createMailer(env)) {
  const notify = adminNotification(inquiry);
  const confirm = clientConfirmation(inquiry);
  const to = (env.NOTIFY_TO || "adam@verifesto.com").split(",").map((s) => s.trim()).filter(Boolean);
  return Promise.all([
    sendAndRecord(env, mailer, inquiry, "notify_status", { to, replyTo: inquiry.email, ...notify }),
    sendAndRecord(env, mailer, inquiry, "confirm_status", { to: inquiry.email, ...confirm })
  ]);
}
__name(sendInquiryEmails, "sendInquiryEmails");
async function submitInquiry(request, env, ctx) {
  checkOrigin(request, env);
  if (env.INTAKE_LIMITER) {
    const key = request.headers.get("cf-connecting-ip") || "unknown";
    const { success } = await env.INTAKE_LIMITER.limit({ key });
    if (!success) throw new HttpError(429, "Too many inquiries at once. Please wait a minute and try again.");
  }
  const body = await readJson(request);
  if (typeof body?.website === "string" && body.website.trim()) return json({ ok: true }, 201);
  const { data, errors } = validateInquiry(body);
  if (Object.keys(errors).length) throw new HttpError(400, "Please check the form.", { errors });
  const inquiry = await env.DB.prepare(
    `INSERT INTO inquiries (full_name, email, phone, company, vision, nda_requested)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING id, full_name, email, phone, company, vision, nda_requested, created_at`
  ).bind(data.full_name, data.email, data.phone, data.company, data.vision, data.nda_requested ? 1 : 0).first();
  ctx.waitUntil(sendInquiryEmails(env, inquiry));
  return json({ id: inquiry.id, created_at: inquiry.created_at }, 201);
}
__name(submitInquiry, "submitInquiry");

// worker/index.js
var ROUTES = {
  "POST /api/intake/submit/": submitInquiry
};
async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  const handler = ROUTES[`${request.method} ${path}`];
  if (!handler) {
    const known = Object.keys(ROUTES).some((r) => r.endsWith(` ${path}`));
    return known ? error(405, "Method not allowed.") : error(404, "Not found.");
  }
  try {
    return await handler(request, env, ctx);
  } catch (err) {
    if (err instanceof HttpError) return error(err.status, err.message, err.extra);
    console.error(`${request.method} ${url.pathname}`, err);
    return error(500, "Something went wrong on our side.");
  }
}
__name(handleApi, "handleApi");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return handleApi(request, env, ctx);
    return env.ASSETS.fetch(request);
  }
};

// node_modules/.pnpm/wrangler@4.176.0_@types+node@26.6.12_vitest@5.1.2_@types+node@26.6.12_vite@6.4.1_@types_9097e2638e3d853cb2b819588821c350/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/.pnpm/wrangler@4.176.0_@types+node@26.6.12_vitest@5.1.2_@types+node@26.6.12_vite@6.4.1_@types_9097e2638e3d853cb2b819588821c350/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error2 = reduceError(e);
    const body = JSON.stringify(error2);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-wHFflk/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// node_modules/.pnpm/wrangler@4.176.0_@types+node@26.6.12_vitest@5.1.2_@types+node@26.6.12_vite@6.4.1_@types_9097e2638e3d853cb2b819588821c350/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-wHFflk/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default,
  handleApi
};
//# sourceMappingURL=index.js.map
