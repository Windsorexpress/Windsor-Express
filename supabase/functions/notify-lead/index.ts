// ============================================================
//  Windsor Express — notify-lead  (Supabase Edge Function)
//
//  Emails the owner (and, once the domain is verified in Resend,
//  the customer) whenever a booking, phone order or sell/trade-in
//  enquiry is saved, and again when one is paid through Stripe.
//
//  Called by the notify_lead() database trigger through pg_net with
//  only { table, id, event }. Everything else is re-read from the
//  database with the service role, so a caller can't inject content,
//  and every email is claimed once in lead_notifications, so a repeat
//  call can't send it twice.
//
//  Resend key: read from Vault (secret 'resend_api_key', via the
//  notify_lead_resend_key() function) unless the edge function secret
//  RESEND_API_KEY is set. It is the same Resend account the Ledger app uses.
//
//  Optional secrets (Supabase → Edge Functions → Secrets):
//    RESEND_API_KEY      overrides the Vault key
//    OWNER_EMAIL         defaults to tanish.ratala@gmail.com.
//                        Until a domain is verified, Resend only delivers
//                        to the email address the Resend account uses.
//    MAIL_FROM           defaults to website@windsor-express.co.uk (falls back
//                        to onboarding@resend.dev while the domain is unverified)
//    CUSTOMER_MAIL_FROM  defaults to bookings@windsor-express.co.uk; set it to an
//                        empty string to stop customer confirmation emails.
//
//  Deploy:  supabase functions deploy notify-lead --no-verify-jwt
// ============================================================

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ENV_RESEND_KEY = Deno.env.get("RESEND_API_KEY") || "";
const OWNER_EMAIL = Deno.env.get("OWNER_EMAIL") || "tanish.ratala@gmail.com";
// windsor-express.co.uk was added to Resend on 11 Dec 2026 (DKIM + SPF at one.com).
// Until Resend marks it verified, a send from the domain is refused with 403;
// owner emails then fall back to Resend's test sender, so nothing is lost.
const MAIL_FROM = Deno.env.get("MAIL_FROM") || "Windsor Express Website <website@windsor-express.co.uk>";
const FALLBACK_FROM = "Windsor Express Website <onboarding@resend.dev>";
const CUSTOMER_MAIL_FROM = Deno.env.get("CUSTOMER_MAIL_FROM") ?? "Windsor Express <bookings@windsor-express.co.uk>";

const SITE = "https://www.windsor-express.co.uk";
const ADMIN_URL = `${SITE}/admin.html`;
const SHOP_PHONE = "07912 150397";
const BRAND = "#22a45d";

type Row = Record<string, unknown>;
type Table = "bookings" | "orders" | "sell_inquiries";
type Event = "created" | "paid";
type Audience = "owner" | "customer";
interface Mail { audience: Audience; from: string; to: string; replyTo?: string; subject: string; heading: string; intro: string; rows: [string, string][]; outro?: string; actions?: { label: string; href: string }[] }

const TABLES: Table[] = ["bookings", "orders", "sell_inquiries"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ADDON_LABELS: Record<string, string> = {
  screen_protector: "Tempered glass screen protector (£10)",
  clear_case: "Clear protective case (£10)",
  free_screen_protector: "FREE screen protector (exit offer, fit at no charge)",
  first_repair_discount_10: "10% first-repair discount (check it is their first repair)",
};

// ---------- helpers ----------
const str = (v: unknown) => (v == null ? "" : String(v)).trim();
const gbp = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? `£${n.toFixed(2)}` : "";
};
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const addonText = (v: unknown) => {
  const ids = Array.isArray(v) ? v.map(String) : [];
  return ids.length ? ids.map((id) => ADDON_LABELS[id] || id).join(", ") : "None";
};
const validEmail = (e: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(e);

// UK-friendly digits for tel: and wa.me links
function intlDigits(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "44" + d.slice(1);
  else if (d.length === 10 && d.startsWith("7")) d = "44" + d;
  return d;
}
function contactActions(r: Row) {
  const actions: { label: string; href: string }[] = [];
  const phone = str(r.phone);
  const d = intlDigits(phone);
  if (d.length >= 11) {
    actions.push({ label: `Call ${phone}`, href: `tel:+${d}` });
    actions.push({ label: "WhatsApp", href: `https://wa.me/${d}` });
  }
  actions.push({ label: "Open admin panel", href: ADMIN_URL });
  return actions;
}
const customerLine = (r: Row) => [str(r.name), str(r.phone), str(r.email)].filter(Boolean).join(" · ");

function serviceLabel(t: string) {
  if (t === "mobile") return { icon: "🚗", short: "home visit", long: "Home visit (we come to you)" };
  if (t === "mail-in") return { icon: "📦", short: "mail-in", long: "Mail-in repair" };
  return { icon: "🏬", short: "walk-in", long: "Walk-in / in store" };
}
function paymentLabel(r: Row, serviceType?: string) {
  if (str(r.payment_status) === "paid") return "✅ Paid online (Stripe)";
  if (str(r.payment_method) === "online") return "💳 Paying online — not paid yet";
  if (serviceType === "walk-in") return "Pay in store";
  if (serviceType === "mail-in") return "Pay when fixed (send a payment link before posting back)";
  if (serviceType) return "Pay by card or cash when it's fixed";
  return "Pay on collection";
}
const deviceOf = (r: Row) => [str(r.brand), str(r.model)].filter(Boolean).join(" ").replace(/^Apple iPhone iPhone/, "Apple iPhone") || "Device";

// ---------- email content ----------
function ownerMail(table: Table, event: Event, r: Row): Mail {
  const replyTo = validEmail(str(r.email)) ? str(r.email) : undefined;
  const actions = contactActions(r);
  const base = { audience: "owner" as const, from: MAIL_FROM, to: OWNER_EMAIL, replyTo, actions,
    outro: replyTo ? `Reply to this email to answer ${str(r.name) || "the customer"} directly.` : undefined };

  if (table === "bookings") {
    const svc = serviceLabel(str(r.service_type));
    const awaiting = event === "created" && str(r.payment_method) === "online" && str(r.payment_status) !== "paid";
    const total = Number(r.total_amount) > 0 ? gbp(r.total_amount) : (str(r.quoted_price) || "Quote needed");
    const rows: [string, string][] = [
      ["Service", svc.long],
      ["Device", deviceOf(r)],
      ["Issue", str(r.issue) || "Not given"],
      ["Screen quality", str(r.quality) || "N/A"],
      ["Price quoted", str(r.quoted_price) || "Custom quote needed"],
      ["Add-ons", addonText(r.addons)],
      ["Total", total],
      ["Payment", paymentLabel(r, str(r.service_type))],
      [svc.short === "home visit" ? "Visit time" : "Preferred time", str(r.time_slot) || "To confirm"],
    ];
    if (str(r.address)) rows.push(["Address", str(r.address)]);
    rows.push(["Customer", customerLine(r)]);
    if (event === "paid") {
      return { ...base, subject: `✅ PAID ${total}: ${deviceOf(r)} – ${str(r.issue) || "repair"}`,
        heading: `Repair paid: ${total}`, intro: `${str(r.name) || "A customer"} has paid online for this ${svc.short} repair.`, rows };
    }
    return { ...base,
      subject: `${svc.icon} New ${svc.short} booking: ${deviceOf(r)} – ${str(r.issue) || "repair"}${awaiting ? " (awaiting payment)" : ""}`,
      heading: `New ${svc.short} booking`,
      intro: awaiting
        ? "They chose to pay online and have been sent to Stripe. You'll get a second email if the payment goes through; if not, give them a call."
        : `${str(r.name) || "A customer"} has booked a repair on the website.`,
      rows };
  }

  if (table === "orders") {
    const product = str(r.product_name) || "Phone";
    const awaiting = event === "created" && str(r.payment_method) === "online" && str(r.payment_status) !== "paid";
    const posted = str(r.fulfillment) === "postage";
    const rows: [string, string][] = [
      ["Phone", product],
      ["Phone price", gbp(r.product_price)],
      ["Add-ons", addonText(r.addons)],
      ["Delivery", posted ? `UK tracked postage (${gbp(r.postage_fee)})` : "Collect in store"],
      ["Total", gbp(r.total_amount)],
      ["Payment", paymentLabel(r)],
    ];
    if (posted) rows.push(["Post to", str(r.address) || "No address given — call them"]);
    rows.push(["Customer", customerLine(r)]);
    if (event === "paid") {
      return { ...base, subject: `✅ PAID ${gbp(r.total_amount)}: ${product}${posted ? " – post it" : ""}`,
        heading: `Phone sold: ${gbp(r.total_amount)}`,
        intro: posted ? `${str(r.name) || "The customer"} has paid. Pack it and post it to the address below.` : `${str(r.name) || "The customer"} has paid and will collect.`,
        rows };
    }
    return { ...base, subject: `🛒 New phone order: ${product}${awaiting ? " (awaiting payment)" : ""}`,
      heading: "New phone order",
      intro: awaiting
        ? "They've been sent to Stripe to pay. You'll get a second email when the payment goes through; if it doesn't, give them a call."
        : `${str(r.name) || "A customer"} has reserved this phone.`,
      rows };
  }

  // sell_inquiries
  const device = str(r.device) || "Device";
  const trade = /\[TRADE-IN/i.test(device);
  return { ...base, subject: `💰 ${trade ? "Trade-in" : "Sell"} enquiry: ${device.replace(/\s*\[TRADE-IN[^\]]*\]/i, "")}`,
    heading: trade ? "Trade-in enquiry" : "Sell enquiry",
    intro: `${str(r.name) || "Someone"} wants ${trade ? "a trade-in value" : "a cash offer"}. They were told you'll be in touch within a few hours.`,
    rows: [["Device", device], ["Condition", str(r.condition) || "Not given"], ["Customer", customerLine(r)]] };
}

function customerMail(table: Table, event: Event, r: Row): Mail | null {
  if (!CUSTOMER_MAIL_FROM) return null;
  const to = str(r.email);
  if (!validEmail(to)) return null;
  const name = str(r.name).split(/\s+/)[0] || "there";
  const common = { audience: "customer" as const, from: CUSTOMER_MAIL_FROM, to, replyTo: OWNER_EMAIL,
    outro: `Any questions, just reply to this email or call us on ${SHOP_PHONE}.\n\nThank you for choosing us,\nThe Windsor Express Team` };
  const online = str(r.payment_method) === "online";

  if (table === "bookings") {
    // Online payers hear from us once Stripe confirms, not when they leave for checkout.
    if (event === "created" && online) return null;
    const svc = str(r.service_type);
    const total = Number(r.total_amount) > 0 ? gbp(r.total_amount) : (str(r.quoted_price) || "To be confirmed");
    const next = svc === "mobile"
      ? "We'll call or text you shortly to confirm the visit time and address. Most repairs are done at your door in about 30 minutes; if yours needs longer, we'll take it with us and bring it back fixed."
      : svc === "mail-in"
      ? "We'll email you prepaid postage instructions shortly so you can send your device to us safely."
      : "We'll confirm your drop-off time by text or email.";
    const rows: [string, string][] = [
      ["Device", deviceOf(r)], ["Issue", str(r.issue)], ["Service", serviceLabel(svc).long],
      ...(svc === "mobile" ? [["Visit", str(r.time_slot) || "To be confirmed"] as [string, string], ["Address", str(r.address)] as [string, string]] : []),
      ["Price", total], ["Payment", paymentLabel(r, svc).replace(/ \(send a payment link.*\)$/, "")],
    ];
    return { ...common, subject: event === "paid" ? "Payment received – your Windsor Express repair" : "Your Windsor Express repair booking",
      heading: event === "paid" ? "Payment received, thank you" : "We've got your booking",
      intro: `Hi ${name}, thanks for booking your repair with Windsor Express. ${next}`, rows };
  }

  if (table === "orders") {
    if (event === "created" && online) return null;
    const posted = str(r.fulfillment) === "postage";
    return { ...common, subject: event === "paid" ? "Order confirmed – your phone from Windsor Express" : "Your phone is reserved – Windsor Express",
      heading: event === "paid" ? "Order confirmed, thank you" : "Your phone is reserved",
      intro: `Hi ${name}, thanks for your order. ${posted ? "We'll pack your phone and let you know as soon as it's posted." : "We'll let you know as soon as it's ready to collect."}`,
      rows: [["Phone", str(r.product_name)], ["Add-ons", addonText(r.addons).replace(/ \(£10\)/g, "")],
        ["Delivery", posted ? "Tracked UK postage" : "Collect"], ["Total", gbp(r.total_amount)],
        ["Payment", event === "paid" ? "Paid online" : "Pay on collection"]] };
  }

  const device = str(r.device).replace(/\s*\[TRADE-IN[^\]]*\]/i, "");
  const trade = /\[TRADE-IN/i.test(str(r.device));
  return { ...common, subject: `We've got your ${trade ? "trade-in" : "sell"} enquiry – Windsor Express`,
    heading: "Thanks, we've got your enquiry",
    intro: `Hi ${name}, thanks for asking us about your ${device}. We'll call or email within a few hours with our best ${trade ? "trade-in value, ready to put toward any phone we sell" : "offer"}. There's no obligation.`,
    rows: [["Device", device], ["Condition", str(r.condition)]] };
}

function render(m: Mail) {
  const rowsHtml = m.rows.filter(([, v]) => v).map(([k, v]) =>
    `<tr><td style="padding:8px 12px;color:#6b7280;font-size:13px;white-space:nowrap;vertical-align:top;border-bottom:1px solid #eef2f0">${esc(k)}</td>` +
    `<td style="padding:8px 12px;color:#111827;font-size:14px;font-weight:600;border-bottom:1px solid #eef2f0">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const buttons = (m.actions || []).map((a) =>
    `<a href="${esc(a.href)}" style="display:inline-block;margin:4px 6px 4px 0;padding:10px 14px;border-radius:8px;background:${BRAND};color:#fff;text-decoration:none;font-weight:700;font-size:14px">${esc(a.label)}</a>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f3f6f4;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:20px">
<div style="background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e3ebe6">
<div style="background:${BRAND};color:#fff;padding:16px 20px;font-weight:800;font-size:18px">${esc(m.heading)}</div>
<div style="padding:18px 20px">
<p style="margin:0 0 14px;color:#111827;font-size:15px;line-height:1.5">${esc(m.intro)}</p>
<table style="width:100%;border-collapse:collapse;margin:0 0 14px">${rowsHtml}</table>
${buttons ? `<div style="margin:0 0 12px">${buttons}</div>` : ""}
${m.outro ? `<p style="margin:0;color:#4b5563;font-size:14px;line-height:1.5">${esc(m.outro).replace(/\n/g, "<br>")}</p>` : ""}
</div></div>
<p style="color:#9ca3af;font-size:12px;text-align:center;margin:12px 0 0">Windsor Express · Phone repairs &amp; sales · <a href="${SITE}" style="color:#9ca3af">windsor-express.co.uk</a></p>
</div></body></html>`;
  const text = [m.heading, "", m.intro, "", ...m.rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), "",
    ...(m.actions || []).map((a) => `${a.label}: ${a.href}`), ...(m.outro ? ["", m.outro] : [])].join("\n");
  return { html, text };
}

// ---------- database (service role) ----------
const dbHeaders = { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" };

async function fetchRecord(table: Table, id: string): Promise<Row | null> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?id=eq.${id}&select=*`, { headers: dbHeaders });
  if (!res.ok) throw new Error(`read ${table} failed (${res.status})`);
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

// Claim one email so it is only ever sent once. Returns the log row id, or null if already sent.
async function claim(table: Table, id: string, event: Event, m: Mail): Promise<number | null> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/lead_notifications?on_conflict=source_table,record_id,event,audience`, {
    method: "POST",
    headers: { ...dbHeaders, Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ source_table: table, record_id: id, event, audience: m.audience, recipient: m.to, status: "sending" }),
  });
  if (!res.ok) throw new Error(`claim failed (${res.status}): ${await res.text()}`);
  const inserted = await res.json();
  if (Array.isArray(inserted) && inserted[0]) return inserted[0].id;
  // Already logged: only retry if the earlier attempt didn't go out.
  const q = `source_table=eq.${table}&record_id=eq.${id}&event=eq.${event}&audience=eq.${m.audience}&select=id,status,attempts`;
  const existing = await (await fetch(`${SUPABASE_URL}/rest/v1/lead_notifications?${q}`, { headers: dbHeaders })).json();
  const row = existing?.[0];
  if (!row || row.status === "sent") return null;
  await logResult(row.id, { status: "sending", attempts: (row.attempts || 1) + 1, recipient: m.to });
  return row.id;
}

async function logResult(logId: number, fields: Row) {
  await fetch(`${SUPABASE_URL}/rest/v1/lead_notifications?id=eq.${logId}`, {
    method: "PATCH",
    headers: { ...dbHeaders, Prefer: "return=minimal" },
    body: JSON.stringify({ ...fields, updated_at: new Date().toISOString() }),
  }).catch(() => {});
}

let cachedKey = "";
async function resendKey(): Promise<string> {
  if (ENV_RESEND_KEY) return ENV_RESEND_KEY;
  if (cachedKey) return cachedKey;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/notify_lead_resend_key`, { method: "POST", headers: dbHeaders, body: "{}" });
  if (!res.ok) return "";
  cachedKey = String((await res.json().catch(() => "")) || "");
  return cachedKey;
}

// No Resend Idempotency-Key: the lead_notifications claim already stops repeats,
// and a cached error for a reused key would block a later retry.
async function sendResend(m: Mail): Promise<{ ok: boolean; id?: string; error?: string }> {
  const RESEND_API_KEY = await resendKey();
  if (!RESEND_API_KEY) return { ok: false, error: "No Resend API key (Vault resend_api_key or RESEND_API_KEY secret)" };
  const { html, text } = render(m);
  const post = (from: string) => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [m.to], subject: m.subject, html, text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
  });
  let res = await post(m.from);
  let data = await res.json().catch(() => ({}));
  // Domain not verified yet (403): the owner still gets the email from the test sender.
  if (res.status === 403 && m.audience === "owner" && m.from !== FALLBACK_FROM) {
    res = await post(FALLBACK_FROM);
    data = await res.json().catch(() => ({}));
  }
  if (!res.ok) return { ok: false, error: `${res.status} ${data?.name || ""} ${data?.message || ""}`.trim() };
  return { ok: true, id: data?.id };
}

// ---------- handler ----------
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  let body: Row;
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }

  const table = str(body.table) as Table;
  const id = str(body.id);
  const event = str(body.event) as Event;
  if (!TABLES.includes(table) || !UUID.test(id) || !["created", "paid"].includes(event)) return json({ error: "bad request" }, 400);
  if (event === "paid" && table === "sell_inquiries") return json({ error: "bad request" }, 400);

  try {
    const record = await fetchRecord(table, id);
    if (!record) return json({ error: "not found" }, 404);
    if (event === "paid" && str(record.payment_status) !== "paid") return json({ skipped: "not paid" }, 409);

    const mails = [ownerMail(table, event, record), customerMail(table, event, record)].filter(Boolean) as Mail[];
    const results: Row[] = [];
    for (const m of mails) {
      const logId = await claim(table, id, event, m);
      if (logId == null) { results.push({ audience: m.audience, skipped: "already sent" }); continue; }
      const sent = await sendResend(m);
      await logResult(logId, sent.ok ? { status: "sent", resend_id: sent.id, detail: null } : { status: "failed", detail: sent.error });
      results.push({ audience: m.audience, ...(sent.ok ? { sent: true } : { error: sent.error }) });
    }
    const failed = results.some((r) => r.error);
    return json({ results }, failed ? 502 : 200);
  } catch (e) {
    console.error("notify-lead", table, id, event, e);
    return json({ error: String(e) }, 500);
  }
});
