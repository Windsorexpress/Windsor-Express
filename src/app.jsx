const { useState, useEffect, useRef } = React;
        // --- CONFIG ---
        const OWNER_EMAIL = "tanish.ratala@gmail.com";
        const SHOP_PHONE  = "+447912150397";
        const INITIAL_PHONE_ID = new URLSearchParams(window.location.search).get('phone');
        // Shop temporarily closed (lease issue at Queen Annes Court, Nov 2026).
        // While true: repairs are home visits ("we come to you": fixed at the
        // customer's address, or taken away and brought back) with mail-in as a
        // fallback, phones ship by post only, and in-store copy is swapped out.
        // Set to false when the shop reopens.
        const SHOP_CLOSED = true;
        const DEFAULT_SERVICE = SHOP_CLOSED ? 'mobile' : 'walk-in';
        // Towns covered by home visits (keep in step with the site's areaServed list).
        const VISIT_AREAS = "Windsor, Eton, Datchet, Old Windsor, Wraysbury, Slough, Langley, Burnham, Maidenhead, Ascot, Sunningdale, Bracknell, Staines, Egham and Virginia Water";
        const SERVICE_LABEL = { 'walk-in': 'Walk-in', 'mail-in': 'Mail-in (UK)', 'mobile': 'We come to you' };
        const DEFAULT_FULFILMENT = SHOP_CLOSED ? 'postage' : 'collect';
        // Google Maps listing (reviews live here) — opens the business profile
        // Real opening status in UK time, so the hero never says "Open now" at midnight.
        function shopOpenLabel() {
            if (SHOP_CLOSED) return 'Shop temporarily closed · we come to you';
            try {
                const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
                const get = (t) => (parts.find(p => p.type === t) || {}).value;
                const mins = parseInt(get('hour'), 10) * 60 + parseInt(get('minute'), 10);
                const sunday = get('weekday') === 'Sun';
                const open = sunday ? 630 : 600, close = sunday ? 1140 : 1200;
                if (mins >= open && mins < close) return 'Open now';
                if (mins < open) return sunday ? 'Opens 10:30am today' : 'Opens 10am today';
                return 'Open 7 days';
            } catch (e) { return 'Open 7 days'; }
        }
        const GOOGLE_MAPS_URL = "https://www.google.com/maps/search/?api=1&query=Windsor%20Express%2C%20Queen%20Annes%20Court%2C%203%20Peascod%20St%2C%20Windsor%20SL4%201DG";
        const apiKey      = "AIzaSyCrIHWXBa5PnlzlxIsl8Qy2_gjuHaioteU";
        // --- SUPABASE (database)  >>> PASTE YOUR PROJECT VALUES (see SETUP-GUIDE) <<< ---
        const SUPABASE_URL      = "https://hqjnhwkkqctuymvzzszy.supabase.co";
        const SUPABASE_ANON_KEY = "sb_publishable_mbRgGL97wHJVQhYDBFJhmQ_63dFxWMH";
        const CHECKOUT_FN_URL   = `${SUPABASE_URL}/functions/v1/create-checkout`;
        const SB_READY = SUPABASE_URL.indexOf("YOUR-") === -1 && typeof window.supabase !== "undefined";
        const sb = SB_READY ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
        // --- ADD-ONS (standard upsells) ---
        const ADDONS = [
            { id: 'screen_protector', label: 'Tempered Glass Screen Protector', price: 10, icon: 'fa-shield-halved', desc: 'Scratch & crack protection, fitted free' },
            { id: 'clear_case',       label: 'Clear Protective Case',           price: 10, icon: 'fa-mobile-screen',  desc: 'Slim, see-through, shock-absorbing' }
        ];
        const POSTAGE_FEE = 4.99; // flat UK tracked postage for posted phone orders
        // --- IPHONE PRICING ---
        // Keep every handset separate so the booking contains the customer's
        // actual model. Grouped labels from older admin data are expanded below.
        const IPHONE_MODEL_EXPANSIONS = {
            "X / Xs / XR / 11": ["iPhone X", "iPhone XS", "iPhone XR", "iPhone 11"],
            "Xs Max": ["iPhone XS Max"],
            "11 Pro": ["iPhone 11 Pro"],
            "11 Pro Max": ["iPhone 11 Pro Max"],
            "12 / 12 Mini": ["iPhone 12", "iPhone 12 mini"],
            "12 Pro / 12 Pro Max": ["iPhone 12 Pro", "iPhone 12 Pro Max"],
            "13 / 13 Mini": ["iPhone 13", "iPhone 13 mini"],
            "13 Pro": ["iPhone 13 Pro"],
            "13 Pro Max": ["iPhone 13 Pro Max"],
            "14 / 14 Plus": ["iPhone 14", "iPhone 14 Plus"],
            "14 Pro": ["iPhone 14 Pro"],
            "14 Pro Max": ["iPhone 14 Pro Max"],
            "15 / 15 Plus": ["iPhone 15", "iPhone 15 Plus"],
            "15 Pro": ["iPhone 15 Pro"],
            "15 Pro Max": ["iPhone 15 Pro Max"],
            "16 / 16 Plus": ["iPhone 16", "iPhone 16 Plus"],
            "16 Pro": ["iPhone 16 Pro"],
            "16 Pro Max": ["iPhone 16 Pro Max"],
            "17": ["iPhone 17"],
            "17 Pro": ["iPhone 17 Pro"],
            "17 Pro Max": ["iPhone 17 Pro Max"]
        };
        const IPHONE_GROUP_PRICES = {
            "X / Xs / XR / 11":    { lcd: 39.99, oled: 59.99 },
            "Xs Max":               { lcd: 44.99, oled: 64.99 },
            "11 Pro":               { lcd: 44.99, oled: 64.99 },
            "11 Pro Max":           { lcd: 49.99, oled: 69.99 },
            "12 / 12 Mini":         { lcd: 49.99, oled: 74.99 },
            "12 Pro / 12 Pro Max":  { lcd: 54.99, oled: 79.99 },
            "13 / 13 Mini":         { lcd: 54.99, oled: 84.99 },
            "13 Pro":               { lcd: 64.99, fhd: 79.99,  oled: 134.99 },
            "13 Pro Max":           { lcd: 69.99, fhd: 84.99,  oled: 139.99 },
            "14 / 14 Plus":         { lcd: 59.99, oled: 94.99 },
            "14 Pro":               { lcd: 69.99, fhd: 89.99,  oled: 149.99 },
            "14 Pro Max":           { lcd: 79.99, fhd: 99.99,  oled: 154.99 },
            "15 / 15 Plus":         { lcd: 74.99, fhd: 94.99,  oled: 154.99 },
            "15 Pro":               { lcd: 79.99, fhd: 99.99,  oled: 159.99 },
            "15 Pro Max":           { lcd: 89.99, fhd: 109.99, oled: 169.99 },
            "16 / 16 Plus":         { lcd: 94.99, fhd: 114.99, oled: 174.99 },
            "16 Pro":               { lcd: 109.99, fhd: 129.99, oled: 219.99 },
            "16 Pro Max":           { lcd: 119.99, fhd: 139.99, oled: 229.99 },
            "17":                   { fhd: 169.99, oled: 249.99 },
            "17 Pro":               { fhd: 179.99, oled: 279.99 },
            "17 Pro Max":           { fhd: 189.99, oled: 289.99 }
        };
        const IPHONE_PRICES = Object.entries(IPHONE_GROUP_PRICES).reduce((models, [group, prices]) => {
            (IPHONE_MODEL_EXPANSIONS[group] || [group]).forEach(model => { models[model] = { ...prices }; });
            return models;
        }, {});
        const TIER_META = {
            lcd:  { label: "LCD",  tagline: "Works perfectly – great value",       textColor: "text-amber-700", bg: "bg-amber-50",  border: "tier-lcd"  },
            fhd:  { label: "FHD",  tagline: "Better colour & brightness",           textColor: "text-blue-700",  bg: "bg-blue-50",   border: "tier-fhd"  },
            oled: { label: "OLED", tagline: "Premium colour, contrast & response", textColor: "text-brand-700", bg: "bg-brand-50",  border: "tier-oled" }
        };
        // Repair types shown in the funnel. 'Screen' is tiered; the rest are a single price.
        const REPAIR_TYPES = [
            { issue: 'Screen',        label: 'Broken Screen',  icon: 'fa-burst',          tiered: true  },
            { issue: 'Battery',       label: 'Battery',        icon: 'fa-battery-half',   key: 'battery' },
            { issue: 'Back Glass',    label: 'Back Glass',     icon: 'fa-clone',          key: 'back_glass' },
            { issue: 'Charging Port', label: 'Charging Port',  icon: 'fa-plug',           key: 'charging_port' },
            { issue: 'Camera',        label: 'Camera',         icon: 'fa-camera',         key: 'rear_camera' },
            { issue: 'Speaker',       label: 'Speaker / Mic',  icon: 'fa-volume-high',    key: 'speaker' }
        ];
        // Maps an issue name to its single-price DB column (Screen handled separately)
        const ISSUE_KEY = REPAIR_TYPES.reduce((m, t) => { if (t.key) m[t.issue] = t.key; return m; }, {});
        // --- LOYALTY ---
        const REWARDS_URL = "https://rewards.windsor-express.co.uk/join";
        // --- GAMES CONSOLES ---
        // Funnel: device -> console + service -> confirm. HDMI, maintenance and
        // liquid metal have fixed prices; everything else is quote-on-diagnostic.
        // Consoles are pay-in-store only: the online checkout re-prices from the
        // repair_prices table, which has no console rows.
        const CONSOLE_BRAND = 'Games Console';
        const CONSOLE_MODELS = ['PS5', 'PS5 Slim', 'PS5 Pro', 'PS4 / PS4 Pro', 'Xbox Series X', 'Xbox Series S', 'Xbox One', 'Nintendo Switch', 'Switch OLED / Lite', 'Switch 2', 'Other console'];
        const isPS5 = (model) => /^PS5/.test(model || '');
        const CONSOLE_SERVICES = [
            { key: 'hdmi',         issue: 'HDMI port repair',                                      label: 'HDMI Port Repair',         icon: 'fa-tv',                     desc: 'No signal, black screen, or a bent or loose HDMI port', price: 85 },
            { key: 'maintenance',  issue: 'Maintenance service (deep clean + fresh thermal paste)', label: 'Maintenance Service',      icon: 'fa-fan',                    desc: 'Full strip-down clean, fresh thermal paste, fan and port check', tag: 'GTA 6 ready', price: 50 },
            { key: 'liquid-metal', issue: 'PS5 liquid metal service',                              label: 'PS5 Liquid Metal Service', icon: 'fa-temperature-arrow-down', desc: 'Hot, loud or shutting down: liquid metal cleaned, re-applied and re-sealed', ps5Only: true, price: 85 },
            { key: 'disc',         issue: 'Disc drive fault',                                      label: 'Disc Drive Fault',         icon: 'fa-compact-disc',           desc: 'Discs not accepted, not reading or stuck inside' },
            { key: 'controller',   issue: 'Controller / Joy-Con drift',                            label: 'Controller / Joy-Con Drift', icon: 'fa-gamepad',               desc: 'Drifting sticks on DualSense, Xbox pads and Joy-Cons' },
            { key: 'power',        issue: "Won't turn on / shuts down",                            label: "Won't Turn On",            icon: 'fa-power-off',              desc: 'No power, blinking lights or random shutdowns' },
            { key: 'other',        issue: 'Other console fault',                                   label: 'Something Else',           icon: 'fa-screwdriver-wrench',     desc: "Tell us what's wrong and we'll diagnose it free" }
        ];
        // GTA 6 launches on PS5 and Xbox Series X|S on 19 Nov 2026 (Rockstar Newswire).
        // Copy switches itself from "launches" to "is out" on the day.
        const GTA6_OUT = Date.now() >= Date.UTC(2026, 10, 19);
        // Deep links from the console landing pages: /?book=console&service=hdmi
        const INITIAL_QUERY = new URLSearchParams(window.location.search);
        const INITIAL_BOOK_CONSOLE = INITIAL_QUERY.get('book') === 'console';
        const INITIAL_CONSOLE_SERVICE = (CONSOLE_SERVICES.find(s => s.key === INITIAL_QUERY.get('service')) || {}).key || '';
        const buildTimeSlots = () => {
            const slots = [];
            const now = new Date();
            const earliestToday = new Date(now.getTime() + 60 * 60 * 1000);
            for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
                const day = new Date(now);
                day.setHours(0, 0, 0, 0);
                day.setDate(day.getDate() + dayOffset);
                const sunday = day.getDay() === 0;
                const openingMinutes = sunday ? 10 * 60 + 30 : 10 * 60;
                const closingMinutes = sunday ? 19 * 60 : 20 * 60;
                const label = new Intl.DateTimeFormat('en-GB', {
                    weekday: 'short', day: 'numeric', month: 'short'
                }).format(day);
                for (let minutes = openingMinutes; minutes < closingMinutes; minutes += 30) {
                    const slotDate = new Date(day);
                    slotDate.setMinutes(minutes);
                    if (dayOffset === 0 && slotDate <= earliestToday) continue;
                    const time = new Intl.DateTimeFormat('en-GB', {
                        hour: 'numeric', minute: '2-digit'
                    }).format(slotDate);
                    slots.push(`${label} at ${time}`);
                }
            }
            return slots;
        };
        const TIME_SLOTS = buildTimeSlots();
        const FAQ_ITEMS = [
            { q: "How long does a repair take?",
              a: "Most iPhone and Samsung screen repairs are done in under 30 minutes. Battery replacements typically take 30–60 minutes. " + (SHOP_CLOSED ? "While our shop is temporarily closed we come to you and do the repair at your door. If a job needs longer or a part ordered in, we take it with us and bring it back fixed." : "We'll give you an accurate time estimate when you drop in.") },
            { q: "Is my data safe with you?",
              a: "100% guaranteed. Our technicians only access the hardware — we never look at your personal photos, messages, or apps. Your data stays completely private." },
            { q: "Do all repairs come with a warranty?",
              a: "Every repair is backed by a 12-month warranty on parts and labour. If anything goes wrong with our work, we fix it for free — no questions asked." },
            { q: SHOP_CLOSED ? "Is the shop open? How do I get a repair?" : "Can I send my phone by post?",
              a: SHOP_CLOSED ? "Our Peascod Street shop is temporarily closed because of an issue with the building's lease, so we now come to you. Book online, pick a time, and we fix it at your home or work, most screens in about 30 minutes. If it needs longer, we take it with us and bring it back fixed. Same parts, same prices, same 12-month warranty." : "Yes! Book the mail-in option online and we'll email you secure prepaid postage instructions. Once repaired, we post it straight back to your door." },
            { q: "Can I trade in my old phone when buying one?",
              a: SHOP_CLOSED ? "Yes. Choose the trade-in option at checkout and we'll value your old phone and knock that amount off any handset we sell. Prefer cash? Ask for a quote and we'll make you an offer." : "Yes! Choose the trade-in option at checkout (or tell us in store) and we'll value your old phone and knock that amount off any handset we sell. Prefer cash? We'll buy it outright instead." },
            { q: "How much does an iPhone screen repair cost in Windsor?",
              a: "iPhone screen repairs start at £39.99, depending on the model and the screen quality you choose. You'll see the exact price for your model when you book online — and every screen comes with our 12-month warranty." },
            { q: SHOP_CLOSED ? "Can I still visit you in Windsor?" : "Where can I find you in Windsor?",
              a: SHOP_CLOSED ? "Not at the moment. Our shop at Queen Annes Court, 3 Peascod Street is temporarily closed due to a lease issue, so please don't travel in. We come to you instead: book a visit online, or call or WhatsApp us on 07912 150397." : "Queen Annes Court, 3 Peascod Street, Windsor SL4 1DG — right in the town centre, two minutes' walk from Windsor Castle. Open seven days a week, no appointment needed." },
            { q: "What payment methods do you accept?",
              a: SHOP_CLOSED ? "Pay online by card when you book, or pay by card or cash when we've fixed it." : "Pay online by card at checkout, or pay in store with cash, all major credit and debit cards, Apple Pay, and Google Pay — whatever works best for you." },
            { q: "Do you repair PS5 and Xbox consoles?",
              a: "Yes. HDMI port repair is £85, a maintenance clean with fresh thermal paste is £50, and a PS5 liquid metal service is £85. We also fix disc drive, power and controller drift faults, with a free diagnostic and a fixed quote before any work starts." },
            { q: "Do you repair water-damaged phones?",
              a: SHOP_CLOSED ? "Yes. Book a visit online for a free diagnostic as soon as you can. We have a strong success rate with water damage, especially if you act quickly. Don't charge it first!" : "Yes — drop in or book online for a free diagnostic. We have a strong success rate with water damage, especially if you act quickly. Don't charge it first!" }
        ];
        // --- GEMINI ---
        const callGemini = async (prompt, isJson = false) => {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
            const payload = { contents: [{ parts: [{ text: prompt }] }] };
            if (isJson) payload.generationConfig = { responseMimeType: "application/json" };
            try {
                const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (!res.ok) return null;
                const data = await res.json();
                const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                return isJson ? JSON.parse(text) : text;
            } catch { return null; }
        };
        // --- HELPERS ---
        const addonTotal = (ids) => (ids || []).reduce((s, id) => { const a = ADDONS.find(x => x.id === id); return s + (a ? a.price : 0); }, 0);
        const addonLabels = (ids) => (ids || []).map(id => { const a = ADDONS.find(x => x.id === id); if (a) return a.label; if (id === 'free_screen_protector') return 'FREE Screen Protector (exit offer)'; if (id === 'first_repair_discount_10') return '10% First-Repair Discount'; return id; });
        const gbp = (n) => `£${Number(n).toFixed(2)}`;
        const phonePricingFor = (phone) => {
            const regular = Number(phone?.price) || 0;
            const candidate = Number(phone?.sale_price);
            const onSale = Number.isFinite(candidate) && candidate > 0 && candidate < regular;
            const current = onSale ? candidate : regular;
            return {
                regular,
                current,
                onSale,
                saving: onSale ? regular - current : 0,
                percent: onSale && regular ? Math.round((1 - (current / regular)) * 100) : 0
            };
        };
        // GA4 event helper (safe if gtag is blocked)
        const track = (name, params) => { try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) {} };
        // --- DATABASE ---
        const saveRow = async (table, row) => {
            if (!sb) return { id: null, ok: false };
            try {
                // Generate the id in the browser so we never need to read the row
                // back. bookings/orders/sell_inquiries are insert-only for the
                // public (no read policy, for privacy), so .select() after insert
                // would be blocked by RLS and fail the whole insert.
                const id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : null;
                const payload = id ? { ...row, id } : row;
                const { error } = await sb.from(table).insert(payload);
                if (error) { console.warn('DB insert error:', error); return { id: null, ok: false }; }
                return { id, ok: true };
            } catch (e) { console.warn(e); return { id: null, ok: false }; }
        };
        // --- STRIPE CHECKOUT (via Supabase Edge Function) ---
        const startCheckout = async (payload) => {
            const request = () => fetch(CHECKOUT_FN_URL, {
                method: 'POST',
                mode: 'cors',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_ANON_KEY}`, 'apikey': SUPABASE_ANON_KEY },
                body: JSON.stringify({ ...payload, returnUrl: `${window.location.origin}/` })
            });
            let res = await request();
            // Retry one transient server/network failure before showing an error.
            if (!res.ok && res.status >= 500) {
                await new Promise(resolve => setTimeout(resolve, 450));
                res = await request();
            }
            const raw = await res.text();
            let data = {};
            try { data = raw ? JSON.parse(raw) : {}; } catch (e) {}
            if (!res.ok) throw new Error(data.error || `checkout request failed (${res.status})`);
            const checkoutUrl = String(data.url || '');
            if (!checkoutUrl.startsWith('https://checkout.stripe.com/')) throw new Error('invalid checkout url returned');
            window.location.assign(checkoutUrl);
            return checkoutUrl;
        };
        // --- EMAIL ---
        // Send as an ordinary URL-encoded form post: still a "simple" request,
        // so the browser skips the CORS preflight FormSubmit's /ajax endpoint
        // rejects. The earlier multipart FormData body reached FormSubmit with
        // every field missing (blank owner emails from late Oct 2026).
        // keepalive lets the request finish when the page moves straight on to
        // Stripe Checkout.
        const fsPost = async (payload) => {
            try {
                const body = new URLSearchParams();
                Object.entries(payload).forEach(([k, v]) => body.append(k, v == null ? '' : String(v)));
                const res = await fetch(`https://formsubmit.co/ajax/${OWNER_EMAIL}`, {
                    method: "POST",
                    headers: { 'Accept': 'application/json' },
                    body,
                    keepalive: true
                });
                if (!res.ok) return false;
                const data = await res.json().catch(() => ({}));
                // FormSubmit answers 200 with success "false" when it refuses a submission.
                return String(data.success) !== 'false';
            } catch { return false; }
        };
        const sendEmail = async (data) => {
            try {
                return await fsPost({
                        _subject: `🚨 NEW ${data.serviceType.toUpperCase()} BOOKING: ${data.brand} ${data.model || ''}`,
                        _autoresponse: `Hi ${data.name || 'there'},\n\nThank you for booking your repair with Windsor Express. We've received your request and a member of our team will be in touch shortly to confirm everything.\n\nYOUR BOOKING\n----------------------------------------\nDevice:   ${data.brand} ${data.model || ''}\nIssue:    ${data.issue}\nService:  ${data.serviceType === 'mail-in' ? 'Mail-in repair' : data.serviceType === 'mobile' ? 'Home visit (we come to you)' : 'Walk-in / in-store'}\n${data.serviceType === 'mobile' ? 'Visit:    ' + (data.time || 'To be confirmed') + '\nAddress:  ' + (data.address || '') + '\n' : ''}\nEstimate: ${data.total != null ? gbp(data.total) : (data.quotedPrice || 'To be confirmed')}\n${data.freeProtector ? 'Freebie:  FREE tempered glass screen protector (worth £10)\n' : ''}${data.discount > 0 ? 'Discount: 10% first-repair discount (-' + gbp(data.discount) + ')\n' : ''}Payment:  ${data.paymentMethod === 'online' ? 'Paid online' : (SHOP_CLOSED ? (data.serviceType === 'mail-in' ? 'Pay when fixed (we send a secure payment link before posting it back)' : 'Pay by card or cash when it is fixed') : 'Pay in store')}\n----------------------------------------\n\n${data.serviceType === 'mail-in' ? "As you chose mail-in, we'll email your prepaid postage instructions shortly so you can send your device to us safely." : data.serviceType === 'mobile' ? "We'll call or text you shortly to confirm the visit time and address. Most repairs are done at your door; if yours needs longer, we'll take it with us and bring it back fixed." : "Please drop in at your selected time and we'll take care of the rest."}\n\nIf you need anything in the meantime, just call us on 07912 150397 and we'll be happy to help.\n\nThank you for choosing us,\nThe Windsor Express Team\nPhone Repairs & Sales\nwindsor-express.co.uk`,
                        email: data.email, name: data.name,
                        "Service Type":       data.serviceType === 'mail-in' ? "📦 Mail-In" : data.serviceType === 'mobile' ? "🚗 HOME VISIT" : "🏬 Walk-in",
                        "Device":             `${data.brand} ${data.model || ''}`,
                        "Issue":              data.issue,
                        "Quality":            data.quality || "N/A",
                        "Price Quote":        data.quotedPrice || "Custom Quote Needed",
                        "Add-ons":            (data.addons && data.addons.length) ? addonLabels(data.addons).join(', ') : "None",
                        "Free Offer":         data.freeProtector ? "🎁 FREE screen protector (exit offer — fit at no charge)" : "None",
                        "Discount":           data.discount > 0 ? `🏷️ 10% FIRST-REPAIR (-${gbp(data.discount)}) — verify first visit before charging` : "None",
                        "Order Total":        data.total != null ? gbp(data.total) : (data.quotedPrice || "TBC"),
                        "Payment":            data.paymentMethod === 'online' ? "💳 Paying online (Stripe)" : (SHOP_CLOSED ? (data.serviceType === 'mail-in' ? "🧾 Pay when fixed — send payment link" : "🧾 Pay on completion (card/cash)") : "🏬 Pay in store"),
                        "Drop-off Time":      data.serviceType === 'mobile' ? "N/A" : (data.time || "N/A"),
                        "Visit Time":         data.serviceType === 'mobile' ? (data.time || "TBC") : "N/A",
                        "Address":            data.address || "N/A",
                        "Customer":           `${data.name} | ${data.phone} | ${data.email}`
                });
            } catch { return false; }
        };
        const sendSellEmail = async (data) => {
            try {
                return await fsPost({
                        _subject: `💰 ${data.intent === 'trade' ? 'TRADE-IN' : 'SELL'} INQUIRY: ${data.device}`,
                        _autoresponse: `Hi ${data.name || 'there'},\n\nThank you for your enquiry to ${data.intent === 'trade' ? 'trade in' : 'sell'} your ${data.device} ${data.intent === 'trade' ? 'with' : 'to'} Windsor Express.\n\nWe've received your details and our team will call or email you within a few hours with our best ${data.intent === 'trade' ? 'trade-in offer — ready to put toward any phone we sell' : 'offer'}. There's no obligation — if you're happy with the price, we'll arrange the rest.\n\nIf you'd like to chat sooner, just call us on 07912 150397.\n\nThank you,\nThe Windsor Express Team\nPhone Repairs & Sales\nwindsor-express.co.uk`,
                        email: data.email, name: data.name,
                        "Device":    data.device,
                        "Condition": data.condition,
                        "Interest":  data.intent === 'trade' ? "🔁 Trade-in toward a phone purchase" : "💷 Cash sale",
                        "Customer":  `${data.name} | ${data.phone} | ${data.email}`
                });
            } catch { return false; }
        };
        const sendOrderEmail = async (data) => {
            try {
                return await fsPost({
                        _subject: `🛒 PHONE ORDER: ${data.product_name}${data.trade_in ? ' (+ TRADE-IN)' : ''}`,
                        _autoresponse: `Hi ${data.name || 'there'},\n\nThank you for your order with Windsor Express. We've received it and it's now being prepared.\n\nYOUR ORDER\n----------------------------------------\nPhone:    ${data.product_name}\nAdd-ons:  ${(data.addons && data.addons.length) ? addonLabels(data.addons).join(', ') : 'None'}\n${data.trade_in ? 'Trade-in: ' + data.trade_in + ' (we\'ll confirm its value with you)\n' : ''}Delivery: ${data.fulfillment === 'postage' ? 'UK postage (' + gbp(data.postage_fee) + ')' : 'Collect in store'}\nTotal:    ${gbp(data.total_amount)}\nPayment:  ${data.payment_method === 'online' ? 'Paid online' : 'Pay on collection'}\n----------------------------------------\n\n${data.fulfillment === 'postage' ? "We'll get your phone packed and posted, and let you know once it's on its way." : "We'll have your phone ready for collection in store and let you know as soon as it's ready."}${data.trade_in ? "\n\nAbout your trade-in: we'll value your old phone and deduct that amount from what you pay (or refund it if you've already paid online). Just bring or post it with proof of your order." : ""}\n\nIf you have any questions, just call us on 07912 150397.\n\nThank you for your custom,\nThe Windsor Express Team\nPhone Repairs & Sales\nwindsor-express.co.uk`,
                        email: data.email, name: data.name,
                        "Phone":        data.product_name,
                        "Phone Price":  gbp(data.product_price),
                        "Add-ons":      (data.addons && data.addons.length) ? addonLabels(data.addons).join(', ') : "None",
                        "Trade-In":     data.trade_in || "None",
                        "Fulfilment":   data.fulfillment === 'postage' ? `📮 UK Postage (${gbp(data.postage_fee)})` : "🏬 Collect in store",
                        "Order Total":  gbp(data.total_amount),
                        "Payment":      data.payment_method === 'online' ? "💳 Paying online (Stripe)" : "🏬 Pay on collection",
                        "Delivery Address": data.address || "N/A",
                        "Customer":     `${data.name} | ${data.phone} | ${data.email}`
                });
            } catch { return false; }
        };
        // ─── STATIC SUB-COMPONENTS ─────────────────────────────────────────────
        const TrustBar = () => (
            <div className="bg-brand-500 text-white py-2 md:py-2.5">
                <div className="max-w-7xl mx-auto px-2 md:px-4 flex items-center justify-center md:flex-wrap gap-x-3 md:gap-x-6 gap-y-1 text-[11px] md:text-sm font-semibold whitespace-nowrap">
                    <span className="flex items-center gap-1 md:gap-1.5"><i className="fas fa-shield-halved"></i> No Fix, No Fee</span>
                    <span className="text-white/30 hidden md:block">·</span>
                    <span className="flex items-center gap-1 md:gap-1.5"><i className={`fas ${SHOP_CLOSED ? 'fa-car' : 'fa-clock'}`}></i> {SHOP_CLOSED ? 'We Come to You' : '30-Min Repairs'}</span>
                    <span className="text-white/30 hidden md:block">·</span>
                    <span className="flex items-center gap-1 md:gap-1.5"><i className="fas fa-medal"></i> 12-Month Warranty</span>
                    <span className="text-white/30 hidden md:block">·</span>
                    <span className="hidden md:flex items-center gap-1.5"><i className="fas fa-arrows-rotate"></i> Trade-Ins Welcome</span>
                </div>
            </div>
        );
        const StatsBar = () => (
            <div className="bg-gray-900 py-8 md:py-12">
                <div className="max-w-4xl mx-auto px-4 grid grid-cols-4 gap-2 md:gap-6 text-center">
                    {[
                        { num: "500+", label: "Repairs Done",    icon: "fa-wrench"        },
                        { num: "~30",  label: "Min Fix Time",    icon: "fa-clock"         },
                        { num: "5.0★", label: "Google Rating",  icon: "fa-star"          },
                        { num: "12mo", label: "Warranty",        icon: "fa-shield-halved" }
                    ].map(({ num, label, icon }, i) => (
                        <div key={i} className="stat-num" style={{ animationDelay: `${i * 0.1}s` }}>
                            <div className="text-brand-400 mb-1 md:mb-2"><i className={`fas ${icon} text-base md:text-xl`}></i></div>
                            <div className="font-display text-3xl md:text-5xl font-black text-white">{num}</div>
                            <div className="text-gray-400 text-[11px] md:text-sm font-medium mt-1 leading-tight">{label}</div>
                        </div>
                    ))}
                </div>
            </div>
        );
        const ServicesTicker = () => {
            const items = [SHOP_CLOSED ? "We come to you" : "iPhone screens fixed in ~30 min", "Samsung battery swaps", "PS5 & Xbox HDMI repair", "PS5 liquid metal service", "Console deep clean", "Joy-Con drift sorted", "Cash for old phones", "Trade-in & upgrade deals", "iPad & tablet repairs", "Water damage rescue", "3-year warranty on phones"];
            const row = items.map((t, i) => (
                <span key={i} className="inline-flex items-center">
                    <span className="mx-5">{t}</span>
                    <i className="fas fa-bolt text-white/40 text-xs"></i>
                </span>
            ));
            return (
                <div className="marquee bg-brand-500 text-white py-3.5 font-display font-bold text-lg tracking-wide select-none" aria-hidden="true">
                    <div className="marquee-track">
                        {row}{row}
                    </div>
                </div>
            );
        };
        const HowItWorks = () => (
            <section className="py-12 md:py-20 bg-white">
                <div className="max-w-5xl mx-auto px-4">
                    <div className="text-center mb-14">
                        <h2 className="font-display text-5xl md:text-6xl font-black text-gray-900 mb-2">How It Works</h2>
                        <p className="text-gray-400 font-medium text-lg">Three steps from broken to fixed</p>
                    </div>
                    <div className="flex flex-col md:flex-row items-center md:items-start gap-10 md:gap-0">
                        {(SHOP_CLOSED ? [
                            { n: "01", title: "Book Online",      body: "Pick your device and the fault, see your price and choose a time. Same prices as our Windsor shop.", icon: "fa-calendar-check", bg: "bg-brand-500" },
                            { n: "02", title: "We Come to You",   body: "We come to your home or work at the time you pick. Most screens are fixed on the spot in about 30 minutes.", icon: "fa-car", bg: "bg-gray-800" },
                            { n: "03", title: "Or We Bring It Back", body: "If it needs longer or a part ordered in, we take it with us and bring it back fixed, with a 12-month warranty.", icon: "fa-rotate-left", bg: "bg-brand-600" }
                        ] : [
                            { n: "01", title: "Book Online",      body: "Pick your device, describe the issue, and choose a time slot. Takes under 2 minutes.",           icon: "fa-calendar-check",       bg: "bg-brand-500"  },
                            { n: "02", title: "Drop It Off",      body: "Choose a preferred drop-off time on Peascod Street. We confirm the time with you after booking.", icon: "fa-store",                bg: "bg-gray-800"   },
                            { n: "03", title: "Collect It Fixed", body: "Most repairs done in 30 minutes. We text you when it's ready — good as new and fully tested.",  icon: "fa-mobile-screen-button", bg: "bg-brand-600"  }
                        ]).map(({ n, title, body, icon, bg }, i) => (
                            <React.Fragment key={i}>
                                <div className="flex-1 w-full md:w-auto flex flex-col items-center text-center px-6">
                                    <div className={`w-16 h-16 ${bg} rounded-2xl flex items-center justify-center text-white text-2xl mb-4 shadow-lg`}>
                                        <i className={`fas ${icon}`}></i>
                                    </div>
                                    <div className="font-display text-6xl font-black text-gray-100 leading-none mb-1">{n}</div>
                                    <h3 className="font-display text-2xl font-bold text-gray-900 mb-2">{title}</h3>
                                    <p className="text-gray-500 text-sm leading-relaxed font-medium max-w-[200px]">{body}</p>
                                </div>
                                {i < 2 && (
                                    <div className="hidden md:flex items-center justify-center w-8 mt-10 flex-shrink-0">
                                        <i className="fas fa-arrow-right text-gray-200 text-xl"></i>
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>
            </section>
        );
        const PhoneImage = ({ phone, compact = false, eager = false }) => {
            const [failed, setFailed] = useState(false);
            const alt = [phone.name, phone.storage, phone.color].filter(Boolean).join(' ');
            return phone.image_url && !failed ? (
                <img
                    src={phone.image_url}
                    alt={alt || 'Phone for sale'}
                    className={`w-full h-full object-contain ${compact ? 'p-1.5' : 'p-5 md:p-6'}`}
                    loading={eager ? 'eager' : 'lazy'}
                    decoding="async"
                    onError={() => setFailed(true)}
                />
            ) : (
                <div className="h-full w-full flex flex-col items-center justify-center text-gray-300 gap-2">
                    <i className={`fas fa-mobile-screen-button ${compact ? 'text-3xl' : 'text-6xl'}`}></i>
                    {!compact && <span className="text-xs font-bold text-gray-400">Photo coming soon</span>}
                </div>
            );
        };
        const phoneSoftwareSupportFor = (phone) => {
            const name = String(phone?.name || '').trim();
            const withOverrides = (automatic) => ({
                platform: String(phone?.software_version || '').trim() || automatic.platform,
                updates: String(phone?.software_support || '').trim() || automatic.updates,
                sourceUrl: String(phone?.software_source_url || '').trim() || automatic.sourceUrl
            });
            if (/(?:samsung\s+)?(?:galaxy\s+)?s25(?:\s|$)/i.test(name)) {
                return withOverrides({
                    platform: 'Android 16 / One UI 8 supported',
                    updates: '7 OS generations · security promised to 2032',
                    sourceUrl: 'https://news.samsung.com/uk/samsung-galaxy-s25-series-sets-the-standard-of-ai-phone-as-a-true-ai-companion'
                });
            }
            if (/(?:samsung\s+)?(?:galaxy\s+)?s24(?:\s|$)/i.test(name)) {
                return withOverrides({
                    platform: 'Android 16 / One UI 8 supported',
                    updates: '7 OS generations · security promised to 2031',
                    sourceUrl: 'https://security.samsungmobile.com/workScope.smsb'
                });
            }
            if (/(?:samsung\s+)?(?:galaxy\s+)?s23(?:\s|$)/i.test(name)) {
                return withOverrides({
                    platform: 'Android 16 / One UI 8 supported',
                    updates: 'Security support originally promised for 5 years',
                    sourceUrl: 'https://news.samsung.com/uk/samsung-begins-official-rollout-of-one-ui-8-to-galaxy-devices'
                });
            }
            if (/iphone\s+(?:1[1-7]e?(?:\s|$)|air(?:\s|$)|se\s*(?:\(|2|3))/i.test(name)) {
                return withOverrides({
                    platform: 'iOS 26 supported',
                    updates: 'Compatible with iOS 27, coming autumn 2026',
                    sourceUrl: 'https://www.apple.com/uk/os/ios/'
                });
            }
            if (/iphone\s+(?:xs|xr)/i.test(name)) {
                return withOverrides({
                    platform: 'Up to iOS 18',
                    updates: 'Not compatible with iOS 26 or iOS 27',
                    sourceUrl: 'https://support.apple.com/en-gb/guide/iphone/iphe3fa5df43/ios'
                });
            }
            return withOverrides({
                platform: 'Software version checked before sale',
                updates: 'Ask us to confirm this model’s remaining update support',
                sourceUrl: null
            });
        };
        const PhoneSoftware = ({ phone, showSource = false }) => {
            const software = phoneSoftwareSupportFor(phone);
            return (
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3 mt-4 text-left">
                    <div className="text-[10px] uppercase tracking-wider text-gray-400 font-black mb-1.5">Software &amp; security</div>
                    <div className="text-xs font-bold text-gray-700"><i className="fas fa-mobile-screen text-brand-500 mr-1.5"></i>{software.platform}</div>
                    <div className="text-[11px] font-semibold text-gray-500 mt-1"><i className="fas fa-shield-halved text-brand-500 mr-1.5"></i>{software.updates}</div>
                    {showSource && software.sourceUrl && (
                        <a href={software.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-[10px] font-bold text-brand-600 underline underline-offset-2 mt-2">
                            Manufacturer support details
                        </a>
                    )}
                    {showSource && <div className="text-[10px] text-gray-400 font-medium mt-1.5">Exact installed version checked before sale; rollout timing can vary.</div>}
                </div>
            );
        };
        const PhoneSalePrice = ({ phone, compact = false }) => {
            const pricing = phonePricingFor(phone);
            return (
                <div className={compact ? 'text-right' : ''}>
                    {pricing.onSale && (
                        <div className="text-xs font-bold text-gray-400 line-through">{gbp(pricing.regular)}</div>
                    )}
                    <div className={`font-display font-black ${compact ? 'text-2xl' : 'text-3xl'} ${pricing.onSale ? 'text-red-600' : 'text-brand-500'}`}>
                        {gbp(pricing.current)}
                    </div>
                    {pricing.onSale && (
                        <div className="text-[11px] font-black text-red-600">Save {gbp(pricing.saving)}</div>
                    )}
                </div>
            );
        };
        const PhoneConditionDetails = ({ phone }) => {
            const battery = Number(phone?.battery_health);
            const hasBattery = phone?.battery_health !== null && phone?.battery_health !== '' && Number.isFinite(battery);
            if (!phone?.professionally_refurbished && !hasBattery) return null;
            return (
                <div className="flex flex-wrap gap-2 mt-3">
                    {phone?.professionally_refurbished && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 text-[11px] font-black px-2.5 py-1">
                            <i className="fas fa-circle-check"></i> Professionally refurbished
                        </span>
                    )}
                    {hasBattery && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 border border-gray-200 text-gray-600 text-[11px] font-black px-2.5 py-1">
                            <i className="fas fa-battery-three-quarters text-brand-500"></i> Battery health {Math.round(battery)}%
                        </span>
                    )}
                </div>
            );
        };
        const FAQSection = () => {
            const [open, setOpen] = useState(null);
            return (
                <section className="py-12 md:py-20 bg-white border-t border-gray-100">
                    <div className="max-w-3xl mx-auto px-4">
                        <div className="text-center mb-12">
                            <h2 className="font-display text-5xl md:text-6xl font-black text-gray-900 mb-2">Questions? Answered.</h2>
                            <p className="text-gray-400 font-medium">Everything you need to know before you visit</p>
                        </div>
                        <div className="space-y-3">
                            {FAQ_ITEMS.map((item, i) => (
                                <div key={i} onClick={() => setOpen(open === i ? null : i)}
                                    className="bg-gray-50 hover:bg-gray-100 transition-colors rounded-2xl overflow-hidden cursor-pointer border border-gray-100">
                                    <div className="flex justify-between items-center p-5 md:p-6">
                                        <h3 className="font-bold text-gray-900 text-sm md:text-base pr-4 leading-snug">{item.q}</h3>
                                        <i className={`fas fa-plus text-brand-500 text-base flex-shrink-0 faq-icon ${open === i ? 'rotated' : ''}`}></i>
                                    </div>
                                    <div className={`faq-body px-5 md:px-6 ${open === i ? 'open' : ''}`}>
                                        <p className="text-gray-500 text-sm leading-relaxed font-medium pb-5">{item.a}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            );
        };
        // ─── MAIN APP ──────────────────────────────────────────────────────────
        const App = () => {
            const [view, setView] = useState(INITIAL_PHONE_ID ? 'shop' : (INITIAL_BOOK_CONSOLE ? 'booking' : 'home'));
            // Mobile menu
            const [menuOpen, setMenuOpen] = useState(false);
            // Console service picked in the funnel (key from CONSOLE_SERVICES)
            const [consoleSvc, setConsoleSvc] = useState(INITIAL_CONSOLE_SERVICE);
            // Repair
            const [funnelStep, setFunnelStep]   = useState(INITIAL_BOOK_CONSOLE ? 2 : 1);
            const [bookingData, setBookingData] = useState({
                serviceType: DEFAULT_SERVICE, brand: INITIAL_BOOK_CONSOLE ? CONSOLE_BRAND : '', model: '', issue: '',
                quality: '', qualityKey: '', quotedPrice: '', time: '', phone: '', name: '', email: '', address: '',
                addons: [], paymentMethod: 'in_store'
            });
            const [isSubmitting, setIsSubmitting] = useState(false);
            // First-repair discount: 10% off, redeemed in store. Pre-ticked for devices
            // that have never completed a booking (localStorage flag set on booking).
            const [firstTimer, setFirstTimer] = useState(() => { try { return !window.localStorage.getItem('we_booked'); } catch (e) { return true; } });
            // Repair price list (loaded from DB; falls back to built-in iPhone list)
            const [repairPrices, setRepairPrices] = useState({ "Apple iPhone": IPHONE_PRICES });
            // Non-screen repair prices: { brand: { model: { battery, back_glass, charging_port, rear_camera, speaker } } }
            const [extraPrices, setExtraPrices] = useState({});
            // Sell / Trade-in
            const [sellData, setSellData]           = useState({ device: '', condition: '', name: '', phone: '', email: '', intent: 'cash' });
            const [isSellSubmitting, setIsSell]     = useState(false);
            // Shop (buy a phone)
            const [phones, setPhones]               = useState([]);
            const [phonesLoading, setPhonesLoading] = useState(true);
            const [selectedPhone, setSelectedPhone] = useState(null);
            const [purchaseData, setPurchaseData]   = useState({ addons: [], fulfillment: DEFAULT_FULFILMENT, paymentMethod: 'online', name: '', phone: '', email: '', address: '', tradeIn: false, tradeDevice: '', tradeCondition: '' });
            const [isBuying, setIsBuying]           = useState(false);
            const openedInitialPhone = useRef(false);
            const [soldNotice, setSoldNotice]       = useState(false);
            // AI
            const [showAIPrompt, setShowAIPrompt]   = useState(false);
            const [aiInput, setAiInput]             = useState('');
            const [isAILoading, setIsAILoading]     = useState(false);
            const [aiDiagnosisMsg, setAiMsg]        = useState('');
            // Vape
            // Confirmation screen (replaces browser alert popups)
            const [confirmation, setConfirmation] = useState(null);
            // Free screen protector claimed via exit-intent popup
            const [freeProtector, setFreeProtector] = useState(false);
            // Non-blocking notice (e.g. cancelled payment)
            const [payNotice, setPayNotice] = useState('');
            // Exit intent (desktop) + timed offer banner (mobile)
            const [showExit, setShowExit] = useState(false);
            const [showMobileOffer, setShowMobileOffer] = useState(false);
            const seenPopup = useRef(false);
            useEffect(() => {
                const handler = (e) => {
                    if (e.clientY <= 0 && !seenPopup.current) { setShowExit(true); seenPopup.current = true; }
                };
                document.addEventListener('mouseleave', handler);
                return () => document.removeEventListener('mouseleave', handler);
            }, []);
            useEffect(() => {
                const t = setTimeout(() => {
                    if (window.innerWidth < 768 && !seenPopup.current) { setShowMobileOffer(true); seenPopup.current = true; }
                }, 25000);
                return () => clearTimeout(t);
            }, []);
            const claimOffer = (source) => {
                setShowExit(false); setShowMobileOffer(false);
                setFreeProtector(true);
                setBookingData(p => ({ ...p, addons: p.addons.filter(a => a !== 'screen_protector') }));
                track('exit_offer_claimed', { source });
                setView('booking'); window.scrollTo(0, 0);
            };
            // Load phones for sale from database
            useEffect(() => {
                if (!sb) { setPhonesLoading(false); return; }
                sb.from('phones').select('*').gt('stock', 0).order('price', { ascending: true })
                  .then(({ data, error }) => { if (!error && data) setPhones(data); setPhonesLoading(false); })
                  .catch(() => setPhonesLoading(false));
            }, []);
            // Keep live inventory understandable to search engines without
            // duplicating stock data in the static HTML.
            useEffect(() => {
                const id = 'phone-inventory-schema';
                document.getElementById(id)?.remove();
                if (!phones.length) return;
                const script = document.createElement('script');
                script.id = id;
                script.type = 'application/ld+json';
                script.textContent = JSON.stringify({
                    '@context': 'https://schema.org',
                    '@type': 'ItemList',
                    name: 'Phones for sale at Windsor Express',
                    itemListElement: phones.map((phone, index) => ({
                        '@type': 'ListItem',
                        position: index + 1,
                        item: {
                            '@type': 'Product',
                            name: [phone.name, phone.storage, phone.color].filter(Boolean).join(' '),
                            description: phone.description || `${phone.condition || 'Refurbished'} unlocked phone with a 3-year Windsor Express warranty.`,
                            image: phone.image_url || undefined,
                            itemCondition: phone.condition === 'New'
                                ? 'https://schema.org/NewCondition'
                                : 'https://schema.org/UsedCondition',
                            offers: {
                                '@type': 'Offer',
                                priceCurrency: 'GBP',
                                price: phonePricingFor(phone).current.toFixed(2),
                                availability: 'https://schema.org/InStock',
                                seller: { '@id': 'https://www.windsor-express.co.uk/#business' },
                                url: `https://www.windsor-express.co.uk/?phone=${encodeURIComponent(phone.id)}`
                            }
                        }
                    }))
                }).replace(/</g, '\\u003c');
                document.head.appendChild(script);
                return () => script.remove();
            }, [phones]);
            useEffect(() => {
                if (!INITIAL_PHONE_ID || openedInitialPhone.current || !phones.length) return;
                openedInitialPhone.current = true;
                const phone = phones.find(item => String(item.id) === String(INITIAL_PHONE_ID));
                if (!phone) {
                    // Linked from a product page, Google Shopping or an old share
                    // after the phone sold: say so instead of a silent stock list.
                    setSoldNotice(true);
                    try { window.history.replaceState({}, '', '/'); } catch (err) {}
                    track('phone_deep_link_sold', { product_id: INITIAL_PHONE_ID });
                    return;
                }
                setSelectedPhone(phone);
                setPurchaseData({ addons: [], fulfillment: DEFAULT_FULFILMENT, paymentMethod: 'online', name: '', phone: '', email: '', address: '', tradeIn: false, tradeDevice: '', tradeCondition: '' });
                setView('checkout');
                window.scrollTo(0, 0);
                track('phone_deep_link_open', { product_id: phone.id });
            }, [phones]);
            // Load the repair price list from database (admin-editable)
            useEffect(() => {
                if (!sb) return;
                sb.from('repair_prices').select('*').eq('active', true).order('sort_order', { ascending: true })
                  .then(({ data, error }) => {
                      if (error || !data || !data.length) return; // keep built-in fallback
                      const grouped = {};
                      const extras = {};
                      const num = v => (v != null && v !== '') ? Number(v) : null;
                       data.forEach(r => {
                           if (!grouped[r.brand]) { grouped[r.brand] = {}; extras[r.brand] = {}; }
                           const tiers = {};
                           if (r.lcd  != null) tiers.lcd  = Number(r.lcd);
                           if (r.fhd  != null) tiers.fhd  = Number(r.fhd);
                           if (r.oled != null) tiers.oled = Number(r.oled);
                           const modelNames = r.brand === 'Apple iPhone'
                               ? (IPHONE_MODEL_EXPANSIONS[r.model] || [r.model])
                               : [r.model];
                           modelNames.forEach(modelName => {
                               grouped[r.brand][modelName] = { ...tiers }; // empty object = listed but quote-only
                               extras[r.brand][modelName] = {
                                   battery: num(r.battery), back_glass: num(r.back_glass),
                                   charging_port: num(r.charging_port), rear_camera: num(r.rear_camera), speaker: num(r.speaker)
                               };
                           });
                       });
                      setRepairPrices(grouped);
                      setExtraPrices(extras);
                  })
                  .catch(() => {});
            }, []);
            // Post-payment redirect handling
            useEffect(() => {
                const q = new URLSearchParams(window.location.search);
                const p = q.get('payment');
                if (p === 'success') {
                    setConfirmation({
                        kind: 'payment',
                        heading: 'Payment Received!',
                        summary: 'Thank you — your payment went through',
                        detail: 'A confirmation email is on its way',
                        next: ["Check your inbox for your receipt and confirmation", "We'll be in touch if we need anything else from you", "Any questions? Call or WhatsApp us any time"]
                    });
                    setView('confirmed');
                } else if (p === 'cancelled') {
                    setPayNotice("Payment cancelled — nothing was charged. You can try again or choose pay in store.");
                }
                if (p) window.history.replaceState({}, '', window.location.pathname);
            }, []);
            // Landing pages link to /#repair-funnel. The funnel only exists once React
            // has rendered, so the browser's own jump to the anchor misses it.
            useEffect(() => {
                if (window.location.hash !== '#repair-funnel') return;
                const t = setTimeout(() => {
                    const el = document.getElementById('repair-funnel');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 150);
                return () => clearTimeout(t);
            }, []);
            const resetForms = () => {
                setFunnelStep(1); setShowAIPrompt(false); setAiMsg(''); setConsoleSvc('');
                try { setFirstTimer(!window.localStorage.getItem('we_booked')); } catch (e) { setFirstTimer(true); }
                setBookingData({ serviceType: DEFAULT_SERVICE, brand: '', model: '', issue: '', quality: '', qualityKey: '', quotedPrice: '', time: '', phone: '', name: '', email: '', address: '', addons: [], paymentMethod: 'in_store' });
                setSellData({ device: '', condition: '', name: '', phone: '', email: '', intent: 'cash' });
                setSelectedPhone(null);
                setPurchaseData({ addons: [], fulfillment: DEFAULT_FULFILMENT, paymentMethod: 'online', name: '', phone: '', email: '', address: '', tradeIn: false, tradeDevice: '', tradeCondition: '' });
            };
            const goHome = () => {
                resetForms(); setConfirmation(null); setView('home');
            };
            // Show the in-page confirmation screen after a successful submission
            const finishWithConfirmation = (conf) => {
                resetForms();
                setConfirmation(conf);
                setView('confirmed');
                window.scrollTo(0, 0);
            };
            // Open the Sell / Trade-In page with a preselected intent ('cash' | 'trade')
            const goSell = (intent) => {
                setSellData(p => ({ ...p, intent: intent || 'cash' }));
                setView('sell');
                window.scrollTo(0, 0);
            };
            // Funnel logic
            const handleBrand = (brand) => {
                setBookingData(p => ({ ...p, brand, model: '', issue: '', quality: '', qualityKey: '', quotedPrice: '', time: '', phone: '', name: '', email: '', address: '', addons: [], paymentMethod: 'in_store' }));
                setConsoleSvc('');
                setFunnelStep(2);
            };
            // ── Games console path ──
            const isConsole = bookingData.brand === CONSOLE_BRAND;
            const deviceLabel = (b) => (b.brand === 'Apple iPhone' || b.brand === CONSOLE_BRAND) ? b.model : `${b.brand} ${b.model}`;
            // Open the funnel on the console step, optionally with a service pre-picked.
            const openConsole = (serviceKey, source) => {
                track('console_open', { service: serviceKey || 'none', source: source || 'unknown' });
                handleBrand(CONSOLE_BRAND);
                setConsoleSvc(serviceKey || '');
                setMenuOpen(false);
                if (view === 'home') {
                    setTimeout(() => { const el = document.getElementById('repair-funnel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
                } else { setView('booking'); window.scrollTo(0, 0); }
            };
            const proceedConsole = (model, svcKey) => {
                const svc = CONSOLE_SERVICES.find(s => s.key === svcKey);
                if (!model || !svc) return;
                setBookingData(p => ({ ...p, model, issue: svc.issue, quality: '', qualityKey: '', quotedPrice: svc.price ? `£${svc.price.toFixed(2)}` : '', paymentMethod: 'in_store' }));
                track('console_service_select', { service: svc.key, console: model });
                setFunnelStep(4);
            };
            // Tapping the second of (console, service) moves straight on — no extra "Continue" tap.
            const pickConsoleModel = (model) => {
                let svc = consoleSvc;
                if (svc === 'liquid-metal' && !isPS5(model)) { svc = ''; setConsoleSvc(''); }
                setBookingData(p => ({ ...p, model }));
                if (svc) proceedConsole(model, svc);
            };
            const pickConsoleService = (key) => {
                setConsoleSvc(key);
                if (bookingData.model) proceedConsole(bookingData.model, key);
            };
            // A brand is "priced" if the DB has at least one model listed for it
            const brandHasModels = (brand) => repairPrices[brand] && Object.keys(repairPrices[brand]).length > 0;
            const modelHasTiers  = (brand, model) => repairPrices[brand] && repairPrices[brand][model] && Object.keys(repairPrices[brand][model]).length > 0;
            const handleIssue = (issue, aiMsg = '') => {
                setBookingData(p => ({ ...p, issue, model: '', quality: '', qualityKey: '', quotedPrice: '' }));
                if (aiMsg) setAiMsg(aiMsg);
                if ((issue === 'Screen' || ISSUE_KEY[issue]) && brandHasModels(bookingData.brand)) setFunnelStep(3);
                else setFunnelStep(4);
            };
            const handleQualitySelect = (key, price) => {
                const label = key === 'lcd' ? 'Standard LCD' : key === 'fhd' ? 'Enhanced FHD' : 'Premium OLED';
                setBookingData({ ...bookingData, quality: label, qualityKey: key, quotedPrice: `£${price.toFixed(2)}` });
                setFunnelStep(4);
            };
            // Screen repair on a model with no screen prices yet (most Samsung, iPad
            // and tablet models): book it as a free quote, same as other unpriced repairs.
            const handleScreenQuote = () => {
                setBookingData({ ...bookingData, quality: '', qualityKey: 'screen_quote', quotedPrice: '' });
                setFunnelStep(4);
            };
            const handleOriginalScreenQuote = () => {
                setBookingData({
                    ...bookingData,
                    quality: 'Genuine / Original Screen (quote required)',
                    qualityKey: 'original_quote',
                    quotedPrice: ''
                });
                setFunnelStep(4);
            };
            const handleSingleSelect = (typeKey, label, price) => {
                setBookingData({ ...bookingData, quality: label, qualityKey: typeKey, quotedPrice: price != null ? `£${price.toFixed(2)}` : '' });
                setFunnelStep(4);
            };
            const singlePriceFor = (brand, model, typeKey) => (extraPrices[brand] && extraPrices[brand][model] && extraPrices[brand][model][typeKey] != null) ? extraPrices[brand][model][typeKey] : null;
            const toggleRepairAddon = (id) => setBookingData(p => ({ ...p, addons: p.addons.includes(id) ? p.addons.filter(x => x !== id) : [...p.addons, id] }));
            const toggleBuyAddon    = (id) => setPurchaseData(p => ({ ...p, addons: p.addons.includes(id) ? p.addons.filter(x => x !== id) : [...p.addons, id] }));
            const handleAIDiagnosis = async (e) => {
                e.preventDefault();
                setIsAILoading(true);
                const result = await callGemini(`Diagnose phone issue: "${aiInput}". JSON: {"diagnosis_message":"...","category":"Screen|Battery|Other"}`, true);
                setIsAILoading(false);
                if (result) handleIssue(result.category, result.diagnosis_message);
                else handleIssue('Other', "Our technicians will diagnose this in-store for free!");
            };
            const repairBase = bookingData.quotedPrice ? parseFloat(bookingData.quotedPrice.replace('£', '')) : null;
            // 10% first-repair discount — redeemed when paying in store
            const firstDiscount = (firstTimer && repairBase !== null && bookingData.paymentMethod === 'in_store') ? Math.round(repairBase * 10) / 100 : 0;
            const repairTotal = (repairBase || 0) + addonTotal(bookingData.addons) - firstDiscount;
            const submitBooking = async (e) => {
                e.preventDefault(); setIsSubmitting(true);
                const aTotal = addonTotal(bookingData.addons);
                const discount = (firstTimer && repairBase !== null && bookingData.paymentMethod === 'in_store') ? Math.round(repairBase * 10) / 100 : 0;
                const total  = (repairBase || 0) + aTotal - discount;
                const row = {
                    type: 'repair', service_type: bookingData.serviceType,
                    brand: bookingData.brand, model: bookingData.model, issue: bookingData.issue,
                    quality: bookingData.quality || null, quoted_price: bookingData.quotedPrice || null,
                    addons: [...bookingData.addons, ...(freeProtector && !isConsole ? ['free_screen_protector'] : []), ...(discount > 0 ? ['first_repair_discount_10'] : [])],
                    addon_total: aTotal, total_amount: total,
                    time_slot: bookingData.time || null, address: bookingData.address || null,
                    name: bookingData.name, phone: bookingData.phone, email: bookingData.email,
                    payment_method: bookingData.paymentMethod, payment_status: 'unpaid'
                };
                const [{ id, ok: saved }, emailed] = await Promise.all([
                    saveRow('bookings', row),
                    sendEmail({ ...bookingData, total, freeProtector: freeProtector && !isConsole, discount })
                ]);
                if (!saved && !emailed) {
                    // Neither the database nor the owner email took it: don't
                    // show "Booking Confirmed!" for a booking nobody received.
                    setIsSubmitting(false);
                    alert("❌ We couldn't send your booking. Please try again, or call or WhatsApp 07912 150397.");
                    return;
                }
                try { window.localStorage.setItem('we_booked', '1'); } catch (err) {}
                track('repair_booking_submit', { value: total, currency: 'GBP', service_type: bookingData.serviceType });
                track('generate_lead', { value: total, currency: 'GBP', lead_type: 'repair' });
                if (bookingData.paymentMethod === 'online' && repairBase !== null && total > 0) {
                    try {
                        await startCheckout({
                            kind: 'repair', recordId: id,
                            customer: { name: bookingData.name, email: bookingData.email, phone: bookingData.phone },
                            repair: { brand: bookingData.brand, model: bookingData.model, issue: bookingData.issue, qualityKey: bookingData.qualityKey },
                            addons: bookingData.addons
                        });
                        return; // browser is redirecting to Stripe
                    } catch {
                        setIsSubmitting(false);
                        alert(`❌ Couldn't start online payment. Please choose '${SHOP_CLOSED ? "Pay when it's fixed" : 'Pay in store'}' or call 07912 150397.`);
                        return;
                    }
                }
                setIsSubmitting(false);
                const wasFree = freeProtector;
                setFreeProtector(false);
                finishWithConfirmation({
                    kind: 'repair',
                    heading: 'Booking Confirmed!',
                    summary: `${deviceLabel(bookingData)} — ${bookingData.issue}${bookingData.quality ? ' (' + bookingData.quality + ')' : ''}`,
                    detail: bookingData.serviceType === 'walk-in' ? (bookingData.time || 'Walk in any time') : bookingData.serviceType === 'mobile' ? `Home visit · ${bookingData.time || 'time to be confirmed'}` : 'Mail-in repair',
                    total: repairBase !== null ? gbp(total) + (isConsole ? (SHOP_CLOSED ? " · pay when it's fixed" : ' · pay in store') : '') : (isConsole ? "Free diagnostic — fixed quote before any work" : "Free quote — we'll confirm your price"),
                    freebie: wasFree && !isConsole,
                    tradeNote: discount > 0 ? `🏷️ 10% first-repair discount applied (−${gbp(discount)}) — we'll confirm it's your first repair with us.` : null,
                    next: bookingData.serviceType === 'mobile'
                        ? ["We'll call or text to confirm your visit time and address",
                           isConsole ? "We check your console over and give you a fixed price before any work starts" : "Most repairs are done at your door in about 30 minutes",
                           "If it needs longer or a part ordered in, we take it with us and bring it back fixed"]
                        : bookingData.serviceType === 'walk-in'
                        ? (isConsole
                            ? ["We'll confirm your preferred drop-off time by text or email",
                               repairBase !== null ? "We check it over first. If it needs anything beyond what you booked, we tell you the price before doing it" : "We open it up, diagnose it free and give you a fixed quote before any work starts",
                               "We'll text you the moment your console is ready to collect"]
                            : ["We'll confirm your preferred drop-off time by text or email", "Most repairs are done in about 30 minutes while you wait", "We'll text you the moment your device is ready"])
                        : ["Check your email — prepaid postage instructions are on their way", "Post your device to us, fully tracked and insured", "We repair it within 24 hours of arrival and post it straight back"]
                });
            };
            const submitSell = async (e) => {
                e.preventDefault(); setIsSell(true);
                const [{ ok: saved }, emailed] = await Promise.all([
                    saveRow('sell_inquiries', {
                        device: sellData.intent === 'trade' ? `${sellData.device} [TRADE-IN]` : sellData.device,
                        condition: sellData.condition,
                        name: sellData.name, phone: sellData.phone, email: sellData.email
                    }),
                    sendSellEmail(sellData)
                ]);
                // Either copy reaching us is enough; the admin panel lists every saved enquiry.
                const ok = saved || emailed;
                setIsSell(false);
                track('sell_quote_submit', { intent: sellData.intent });
                track('generate_lead', { lead_type: sellData.intent === 'trade' ? 'trade_in' : 'sell' });
                if (ok) {
                    const isTrade = sellData.intent === 'trade';
                    finishWithConfirmation({
                        kind: 'sell',
                        heading: isTrade ? 'Trade-In Request Sent!' : 'Quote Request Sent!',
                        summary: sellData.device,
                        detail: `Condition: ${sellData.condition || 'to be checked'}`,
                        total: isTrade ? 'Trade-in value coming your way' : 'Cash offer coming your way',
                        next: isTrade
                            ? (SHOP_CLOSED
                                ? ["We'll call or email you within a few hours with your trade-in value", "Happy with it? Pick any phone we sell and pay only the difference", "We can collect your old phone when we come to you"]
                                : ["We'll call or email you within a few hours with your trade-in value", "Happy with it? Pick any phone we sell and pay only the difference", "Bring your old phone in — we check it, you walk out with your upgrade"])
                            : (SHOP_CLOSED
                                ? ["We'll call or email you within a few hours with our best offer", "No obligation — if you're happy with it, we'll take it from there", "We'll arrange a time to come to you, check it and complete the sale"]
                                : ["We'll call or email you within a few hours with our best cash offer", "No obligation — if you're happy, just bring your device in", "We check it on the spot and pay you instantly in cash"])
                    });
                }
                else alert("❌ Something went wrong. Please call 07912 150397.");
            };
            const openBuy = (phone) => {
                setSelectedPhone(phone);
                setPurchaseData({ addons: [], fulfillment: DEFAULT_FULFILMENT, paymentMethod: 'online', name: '', phone: '', email: '', address: '', tradeIn: false, tradeDevice: '', tradeCondition: '' });
                setView('checkout');
                try { window.history.replaceState({}, '', `/?phone=${encodeURIComponent(phone.id)}`); } catch (err) {}
                window.scrollTo(0, 0);
            };
            const setFulfillment = (f) => setPurchaseData(p => ({ ...p, fulfillment: f, paymentMethod: f === 'postage' ? 'online' : p.paymentMethod }));
            const buyAddonTotal = addonTotal(purchaseData.addons);
            const buyPostage    = purchaseData.fulfillment === 'postage' ? POSTAGE_FEE : 0;
            const buyTotal      = (selectedPhone ? phonePricingFor(selectedPhone).current : 0) + buyAddonTotal + buyPostage;
            const submitPurchase = async (e) => {
                e.preventDefault(); setIsBuying(true);
                const aTotal = addonTotal(purchaseData.addons);
                const postage = purchaseData.fulfillment === 'postage' ? POSTAGE_FEE : 0;
                const currentPhonePrice = phonePricingFor(selectedPhone).current;
                const total = currentPhonePrice + aTotal + postage;
                const tradeInfo = purchaseData.tradeIn && purchaseData.tradeDevice
                    ? `${purchaseData.tradeDevice} (${purchaseData.tradeCondition || 'condition TBC'})`
                    : null;
                const row = {
                    type: 'phone_order', product_id: selectedPhone.id,
                    product_name: `${selectedPhone.name}${selectedPhone.storage ? ' ' + selectedPhone.storage : ''}`,
                    product_price: currentPhonePrice,
                    addons: purchaseData.addons, addon_total: aTotal,
                    fulfillment: purchaseData.fulfillment, postage_fee: postage, total_amount: total,
                    name: purchaseData.name, phone: purchaseData.phone, email: purchaseData.email,
                    address: purchaseData.fulfillment === 'postage' ? purchaseData.address : null,
                    payment_method: purchaseData.paymentMethod, payment_status: 'unpaid'
                };
                // Log the trade-in as a sell enquiry so it shows in the admin dashboard
                if (tradeInfo) {
                    saveRow('sell_inquiries', {
                        device: `${purchaseData.tradeDevice} [TRADE-IN against ${row.product_name}]`,
                        condition: purchaseData.tradeCondition || 'TBC',
                        name: purchaseData.name, phone: purchaseData.phone, email: purchaseData.email
                    });
                }
                const [{ id, ok: saved }, emailed] = await Promise.all([
                    saveRow('orders', row),
                    sendOrderEmail({ ...row, trade_in: tradeInfo })
                ]);
                if (!saved && !emailed) {
                    setIsBuying(false);
                    alert("❌ We couldn't send your order. Please try again, or call or WhatsApp 07912 150397.");
                    return;
                }
                track('phone_order_submit', { value: total, currency: 'GBP', trade_in: !!tradeInfo });
                track('generate_lead', { value: total, currency: 'GBP', lead_type: 'phone_order' });
                if (purchaseData.paymentMethod === 'online') {
                    try {
                        await startCheckout({
                            kind: 'phone', recordId: id, phoneId: selectedPhone.id,
                            addons: purchaseData.addons, fulfillment: purchaseData.fulfillment,
                            customer: { name: purchaseData.name, email: purchaseData.email, phone: purchaseData.phone }
                        });
                        return;
                    } catch {
                        setIsBuying(false);
                        alert(SHOP_CLOSED
                            ? "❌ Couldn't start online payment. Please try again, or call or WhatsApp 07912 150397."
                            : "❌ Couldn't start online payment. Please choose 'Pay in store' or call 07912 150397.");
                        return;
                    }
                }
                setIsBuying(false);
                finishWithConfirmation({
                    kind: 'order',
                    heading: 'Phone Reserved!',
                    summary: row.product_name,
                    detail: 'Collect in store · pay on collection',
                    total: gbp(total),
                    tradeNote: tradeInfo ? `🔁 Trade-in: ${tradeInfo} — bring it with you and we'll knock its value off what you pay.` : null,
                    next: tradeInfo
                        ? ["We'll text you as soon as your phone is ready to collect", "Bring your old phone — we'll value it on the spot", "Pay only the difference and walk out with your upgrade"]
                        : ["We'll text you as soon as your phone is ready to collect", "Drop in any time during opening hours", "Pay in store — cash, card, Apple Pay or Google Pay"]
                });
            };
            const stepLabels    = ['Device', 'Issue', 'Model & Quality', 'Confirm'];
            const progressPct   = ((funnelStep - 1) / 3) * 100;
            const waMessage = view === 'checkout' && selectedPhone
                ? `Hi Windsor Express! I'm interested in the ${selectedPhone.name}${selectedPhone.storage ? ` ${selectedPhone.storage}` : ''} listed for ${gbp(phonePricingFor(selectedPhone).current)}. Is it still available?`
                : view === 'shop'
                    ? "Hi Windsor Express! I'd like some help choosing a phone from your current stock."
                    : view === 'sell'
                        ? "Hi Windsor Express! I'd like a cash or trade-in value for my phone."
                        : "Hi Windsor Express! I'd like to book a repair / get a quote.";
            const waMsg = encodeURIComponent(waMessage);
            // ── FUNNEL ──
            const renderFunnel = () => (
                <div id="repair-funnel" className="scroll-mt-20 md:scroll-mt-24 max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden relative">
                    {isSubmitting && (
                        <div className="absolute inset-0 bg-white/90 z-50 flex flex-col items-center justify-center">
                            <div className="w-14 h-14 border-4 border-brand-100 border-t-brand-500 rounded-full animate-spin mb-4"></div>
                            <p className="font-bold text-gray-700">Submitting your booking...</p>
                        </div>
                    )}
                    {/* Header + progress */}
                    <div className="bg-gray-50 border-b border-gray-100 p-5">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-display text-2xl font-black text-gray-900">Book Your Repair</h3>
                            <span className="text-xs font-bold text-brand-600 bg-brand-50 px-3 py-1.5 rounded-full">Step {funnelStep} / 4</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-1.5 mb-2">
                            <div className="bg-brand-500 h-1.5 rounded-full progress-bar-fill" style={{ width: `${progressPct}%` }}></div>
                        </div>
                        <div className="flex justify-between">
                            {stepLabels.map((l, i) => (
                                <span key={i} className={`text-xs font-medium ${i + 1 <= funnelStep ? 'text-brand-600' : 'text-gray-300'}`}>{l}</span>
                            ))}
                        </div>
                        {isConsole ? (
                            <div className="mt-3 bg-gray-900 text-white text-xs font-bold px-3 py-2 rounded-lg text-center">
                                🎮 Fixed prices · checked before any work · <span className="text-brand-400">no fix, no fee</span>
                            </div>
                        ) : freeProtector ? (
                            <div className="mt-3 bg-brand-500 text-white text-xs font-bold px-3 py-2 rounded-lg text-center">
                                🎁 FREE screen protector locked in — complete your booking to claim it
                            </div>
                        ) : (
                            <div className="mt-3 bg-gray-900 text-white text-xs font-bold px-3 py-2 rounded-lg text-center">
                                🏷️ First repair with us? <span className="text-brand-400">10% off</span> when you book online & {SHOP_CLOSED ? "pay when it's fixed" : 'pay in store'}
                            </div>
                        )}
                    </div>
                    <div className="p-4 sm:p-6 md:p-8 min-h-[400px]">
                        {/* STEP 1 */}
                        {funnelStep === 1 && (
                            <div className="fade-in">
                                <div className="flex bg-gray-100 rounded-xl p-1 mb-5 md:mb-7 max-w-xs mx-auto">
                                    {(SHOP_CLOSED ? ['mobile', 'mail-in'] : ['walk-in', 'mail-in']).map(t => (
                                        <button key={t} onClick={() => setBookingData({ ...bookingData, serviceType: t })}
                                            className={`flex-1 py-2.5 rounded-lg font-bold text-xs md:text-sm transition-all ${bookingData.serviceType === t ? 'bg-white shadow text-brand-600' : 'text-gray-400 hover:text-gray-600'}`}>
                                            <i className={`fas ${t === 'walk-in' ? 'fa-store' : t === 'mobile' ? 'fa-car' : 'fa-box'} mr-1.5`}></i>
                                            {SERVICE_LABEL[t]}
                                        </button>
                                    ))}
                                </div>
                                {bookingData.serviceType === 'mobile' && (
                                    <p className="text-center text-xs text-gray-500 font-medium -mt-2 mb-4 md:mb-5 max-w-md mx-auto">Our shop is temporarily closed, so we fix it at your home or work. Covering {VISIT_AREAS}.</p>
                                )}
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-5 md:mb-7">What needs fixing?</h4>
                                <div className="grid grid-cols-2 gap-3 md:gap-4 mb-3 md:mb-4">
                                    {[
                                        { brand: 'Apple iPhone',  iconClass: 'fab fa-apple',           color: 'text-gray-800', label: 'iPhone'  },
                                        { brand: 'Samsung',       iconClass: 'fas fa-mobile-android',  color: 'text-blue-600', label: 'Samsung' },
                                        { brand: 'iPad',          iconClass: 'fas fa-tablet-screen-button', color: 'text-gray-800', label: 'iPad' },
                                        { brand: 'Tablet',        iconClass: 'fas fa-tablet-screen-button', color: 'text-brand-600', label: 'Tablet' }
                                    ].map(({ brand, iconClass, color, label }) => (
                                        <div key={brand} onClick={() => handleBrand(brand)}
                                            className="funnel-card border-gray-200 rounded-2xl p-4 md:p-6 text-center bg-white card-shine">
                                            <i className={`${iconClass} text-3xl md:text-4xl mb-2 md:mb-3 ${color} block`}></i>
                                            <div className="font-bold text-gray-900">{label}</div>
                                        </div>
                                    ))}
                                </div>
                                {/* Dedicated console entry: HDMI repair, maintenance, PS5 liquid metal */}
                                <div onClick={() => openConsole('', 'funnel_step1')} role="button" aria-label="Book a games console repair or service"
                                    className="funnel-card card-shine border-gray-900 bg-gray-900 rounded-2xl p-4 md:p-5 mb-2 flex items-center gap-3.5 text-left">
                                    <i className="fas fa-gamepad text-3xl text-brand-400 flex-shrink-0"></i>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-bold text-white flex items-center gap-2 flex-wrap">
                                            Games Console
                                            <span className="bg-brand-500 text-white text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full">{GTA6_OUT ? 'GTA 6 is out' : 'GTA 6 · 19 Nov'}</span>
                                        </div>
                                        <div className="text-xs text-gray-400 font-medium mt-0.5">HDMI repair £85 · maintenance clean £50 · PS5 liquid metal £85</div>
                                    </div>
                                    <i className="fas fa-arrow-right text-brand-400 flex-shrink-0"></i>
                                </div>
                                <button onClick={() => handleBrand('Other Device')}
                                    className="w-full text-gray-400 text-sm font-semibold hover:text-brand-500 transition-colors py-3 underline underline-offset-2">
                                    Laptop or other device →
                                </button>
                                {/* Cross-sell: not here to fix something */}
                                <div className="flex items-center justify-center gap-4 mt-3 pt-4 border-t border-gray-100 text-xs font-bold flex-wrap">
                                    <span className="text-gray-300 uppercase tracking-wider">Not here for a repair?</span>
                                    <a href="/phones-for-sale-windsor.html" onClick={() => track('funnel_crosslink', { to: 'shop' })} className="text-brand-600 hover:text-brand-700 transition-colors">Buy a phone →</a>
                                    <button onClick={() => { track('funnel_crosslink', { to: 'sell' }); goSell('cash'); }} className="text-brand-600 hover:text-brand-700 transition-colors">Sell / trade in →</button>
                                </div>
                            </div>
                        )}
                        {/* STEP 2 — games console: pick console + service */}
                        {funnelStep === 2 && isConsole && (
                            <div className="fade-in">
                                <button onClick={() => setFunnelStep(1)} className="flex items-center gap-1.5 text-sm text-gray-400 font-semibold mb-5 hover:text-brand-500 transition-colors">
                                    <i className="fas fa-arrow-left text-xs"></i> Back
                                </button>
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-5">Console Repair &amp; Servicing</h4>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">1. Which console?</label>
                                <div className="grid grid-cols-3 gap-2 mb-5">
                                    {CONSOLE_MODELS.map(m => (
                                        <button type="button" key={m} onClick={() => pickConsoleModel(m)} aria-pressed={bookingData.model === m}
                                            className={`min-h-[48px] px-1.5 py-2 rounded-xl border-2 font-bold text-xs sm:text-sm leading-tight transition-colors ${bookingData.model === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'}`}>
                                            {m}
                                        </button>
                                    ))}
                                </div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">2. What do you need?</label>
                                <div className="space-y-2">
                                    {CONSOLE_SERVICES.filter(s => !s.ps5Only || !bookingData.model || isPS5(bookingData.model)).map(s => (
                                        <button type="button" key={s.key} onClick={() => pickConsoleService(s.key)} aria-pressed={consoleSvc === s.key}
                                            className={`funnel-card w-full text-left rounded-xl p-3.5 flex items-center gap-3 ${consoleSvc === s.key ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white'}`}>
                                            <i className={`fas ${s.icon} text-xl text-brand-500 w-7 text-center flex-shrink-0`}></i>
                                            <span className="flex-1 min-w-0">
                                                <span className="font-bold text-gray-900 text-sm flex items-center gap-2 flex-wrap">
                                                    {s.label}
                                                    {s.tag && <span className="bg-gray-900 text-white text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full">{s.tag}</span>}
                                                    {s.ps5Only && <span className="bg-gray-100 text-gray-500 text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full">PS5 only</span>}
                                                </span>
                                                <span className="block text-xs text-gray-400 font-medium mt-0.5">{s.desc}</span>
                                            </span>
                                            {s.price
                                                ? <span className="font-display text-xl font-black text-brand-600 flex-shrink-0">£{s.price}</span>
                                                : <span className="text-[11px] font-bold text-gray-400 flex-shrink-0 text-right leading-tight">Free<br />quote</span>}
                                        </button>
                                    ))}
                                </div>
                                <p className="text-xs text-gray-400 font-medium text-center mt-4">
                                    {consoleSvc && !bookingData.model ? 'Now pick your console above to continue.' : 'Fixed prices. We check it over first, and nothing extra is done without your OK.'}
                                </p>
                            </div>
                        )}
                        {/* STEP 2 — issue */}
                        {funnelStep === 2 && !isConsole && !showAIPrompt && (
                            <div className="fade-in">
                                <button onClick={() => setFunnelStep(1)} className="flex items-center gap-1.5 text-sm text-gray-400 font-semibold mb-6 hover:text-brand-500 transition-colors">
                                    <i className="fas fa-arrow-left text-xs"></i> Back
                                </button>
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-7">What's the problem?</h4>
                                {aiDiagnosisMsg && (
                                    <div className="mb-5 p-4 bg-indigo-50 rounded-xl border border-indigo-100 text-indigo-700 text-sm font-medium flex gap-3 items-start">
                                        <i className="fas fa-robot mt-0.5 flex-shrink-0"></i>
                                        <span>{aiDiagnosisMsg}</span>
                                    </div>
                                )}
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-3">
                                    {REPAIR_TYPES.map(({ issue, icon, label }) => (
                                        <div key={issue} onClick={() => handleIssue(issue)}
                                            className="funnel-card border-gray-200 rounded-2xl p-4 text-center card-shine">
                                            <i className={`fas ${icon} text-2xl md:text-3xl mb-2 text-brand-500 block`}></i>
                                            <div className="font-bold text-gray-800 text-sm md:text-base">{label}</div>
                                        </div>
                                    ))}
                                    <div onClick={() => handleIssue('Other')}
                                        className="funnel-card border-gray-200 rounded-2xl p-4 text-center card-shine">
                                        <i className="fas fa-screwdriver-wrench text-2xl md:text-3xl mb-2 text-brand-500 block"></i>
                                        <div className="font-bold text-gray-800 text-sm md:text-base">Something Else</div>
                                    </div>
                                </div>
                                <div onClick={() => setShowAIPrompt(true)}
                                    className="funnel-card border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 rounded-2xl p-5 text-center text-indigo-700 card-shine">
                                    <i className="fas fa-robot text-2xl mb-1.5 block"></i>
                                    <div className="font-bold text-sm md:text-base">Not sure? AI Diagnosis ✨</div>
                                    <div className="text-xs text-indigo-400 font-medium mt-1">Describe it and we'll figure it out</div>
                                </div>
                            </div>
                        )}
                        {/* STEP 2 — AI prompt */}
                        {funnelStep === 2 && !isConsole && showAIPrompt && (
                            <div className="fade-in">
                                <button onClick={() => setShowAIPrompt(false)} className="flex items-center gap-1.5 text-sm text-gray-400 font-semibold mb-6 hover:text-brand-500 transition-colors">
                                    <i className="fas fa-arrow-left text-xs"></i> Back
                                </button>
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-2">Describe the Issue</h4>
                                <p className="text-gray-400 text-sm font-medium text-center mb-6">Be as specific as you like — the more detail the better</p>
                                <form onSubmit={handleAIDiagnosis} className="space-y-4">
                                    <textarea value={aiInput} onChange={e => setAiInput(e.target.value)}
                                        className="w-full p-4 border-2 border-indigo-100 focus:border-indigo-400 rounded-2xl outline-none min-h-[120px] resize-none font-medium text-gray-700 placeholder-gray-300 transition-colors"
                                        placeholder="e.g. Screen is flickering at the top and there's a faint green line..." required />
                                    <button type="submit" disabled={isAILoading}
                                        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl shadow-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                                        {isAILoading
                                            ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Analysing...</>
                                            : <><i className="fas fa-wand-magic-sparkles"></i> Diagnose My Phone</>}
                                    </button>
                                </form>
                            </div>
                        )}
                        {/* STEP 3 — model & quality */}
                        {funnelStep === 3 && (
                            <div className="fade-in">
                                <button onClick={() => setFunnelStep(2)} className="flex items-center gap-1.5 text-sm text-gray-400 font-semibold mb-6 hover:text-brand-500 transition-colors">
                                    <i className="fas fa-arrow-left text-xs"></i> Back
                                </button>
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-6">{bookingData.issue === 'Screen' ? 'Model & Screen Quality' : `${bookingData.issue} Repair`}</h4>
                                <div className="mb-6">
                                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{bookingData.brand} Model</label>
                                    <select onChange={e => setBookingData({ ...bookingData, model: e.target.value, quality: '', qualityKey: '', quotedPrice: '' })} value={bookingData.model}
                                        className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none bg-white font-medium text-gray-700 transition-colors">
                                        <option value="">— Choose your model —</option>
                                        {Object.keys(repairPrices[bookingData.brand] || {}).map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                </div>
                                {/* Screen: quality tiers */}
                                {bookingData.model && bookingData.issue === 'Screen' && modelHasTiers(bookingData.brand, bookingData.model) && (
                                    <div className="space-y-3">
                                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Screen Quality</label>
                                        {Object.entries(repairPrices[bookingData.brand][bookingData.model]).map(([key, price]) => {
                                            const t = TIER_META[key];
                                            return (
                                                <button type="button" key={key} onClick={() => handleQualitySelect(key, price)}
                                                    className={`funnel-card w-full text-left ${t.border} border-gray-200 rounded-xl p-4 flex justify-between items-center ${t.bg}`}>
                                                    <div>
                                                        <div className={`font-black text-base ${t.textColor}`}>{t.label} Screen</div>
                                                        <div className="text-gray-400 text-xs font-medium mt-0.5">{t.tagline}</div>
                                                    </div>
                                                    <div className="font-display text-3xl font-black text-gray-800">£{price.toFixed(2)}</div>
                                                </button>
                                            );
                                        })}
                                        {(bookingData.brand === 'Apple iPhone' || bookingData.brand === 'Samsung') && (
                                            <button type="button" onClick={handleOriginalScreenQuote}
                                                className="funnel-card w-full text-left border-violet-200 rounded-xl p-4 flex justify-between items-center bg-violet-50">
                                                <div>
                                                    <div className="font-black text-base text-violet-800">Genuine / Original Screen</div>
                                                    <div className="text-violet-500 text-xs font-medium mt-0.5">Subject to model and part availability; we confirm the price before any work</div>
                                                </div>
                                                <div className="font-display text-2xl font-black text-violet-800">Quote</div>
                                            </button>
                                        )}
                                    </div>
                                )}
                                {/* Screen on a model with no screen prices: free quote instead of a dead end */}
                                {bookingData.model && bookingData.issue === 'Screen' && !modelHasTiers(bookingData.brand, bookingData.model) && (
                                    <div className="space-y-3">
                                        <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 text-center">
                                            <p className="text-sm text-gray-600 font-medium">We'll confirm the exact price for your <span className="font-bold text-gray-800">{bookingData.model}</span> screen repair — it's a quick free quote.</p>
                                        </div>
                                        <button type="button" onClick={handleScreenQuote}
                                            className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-4 rounded-xl shadow-lg transition-colors">
                                            Continue — get my quote →
                                        </button>
                                    </div>
                                )}
                                {/* Single-price repairs (battery, back glass, charging port, camera, speaker) */}
                                {bookingData.model && bookingData.issue !== 'Screen' && (() => {
                                    const key = ISSUE_KEY[bookingData.issue];
                                    const price = singlePriceFor(bookingData.brand, bookingData.model, key);
                                    return price != null ? (
                                        <div onClick={() => handleSingleSelect(key, `${bookingData.issue} Repair`, price)}
                                            className="funnel-card tier-oled border-gray-200 rounded-xl p-4 flex justify-between items-center bg-brand-50">
                                            <div>
                                                <div className="font-black text-base text-brand-700">{bookingData.issue} Repair</div>
                                                <div className="text-gray-400 text-xs font-medium mt-0.5">12-month warranty included</div>
                                            </div>
                                            <div className="font-display text-3xl font-black text-gray-800">£{price.toFixed(2)}</div>
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="bg-brand-50 border border-brand-100 rounded-xl p-4 text-center">
                                                <p className="text-sm text-gray-600 font-medium">We'll confirm the exact price for your <span className="font-bold text-gray-800">{bookingData.model}</span> {bookingData.issue.toLowerCase()} repair — it's a quick free quote.</p>
                                            </div>
                                            <button type="button" onClick={() => handleSingleSelect(key, `${bookingData.issue} Repair`, null)}
                                                className="w-full bg-brand-500 hover:bg-brand-600 text-white font-bold py-4 rounded-xl shadow-lg transition-colors">
                                                Continue — get my quote →
                                            </button>
                                        </div>
                                    );
                                })()}
                            </div>
                        )}
                        {/* STEP 4 — confirm */}
                        {funnelStep === 4 && (
                            <div className="fade-in">
                                <button onClick={() => { if (isConsole) setConsoleSvc(''); setFunnelStep(brandHasModels(bookingData.brand) && (bookingData.issue === 'Screen' || ISSUE_KEY[bookingData.issue]) ? 3 : 2); }}
                                    className="flex items-center gap-1.5 text-sm text-gray-400 font-semibold mb-5 hover:text-brand-500 transition-colors">
                                    <i className="fas fa-arrow-left text-xs"></i> Back
                                </button>
                                <h4 className="font-display text-3xl font-black text-gray-900 text-center mb-5">Confirm Your Booking</h4>
                                {/* Summary */}
                                <div className="bg-gradient-to-br from-brand-50 to-green-50 border border-brand-100 rounded-2xl p-5 text-center mb-5">
                                    <div className="text-xs font-bold text-brand-600 uppercase tracking-widest mb-1">{isConsole ? 'Your Console' : 'Your Repair'}</div>
                                    <div className="font-display text-xl font-black text-gray-900 leading-tight">
                                        {deviceLabel(bookingData)} — {bookingData.issue}
                                        {bookingData.quality && <span className="text-brand-600"> ({bookingData.quality})</span>}
                                    </div>
                                    <div className="text-xs text-gray-400 font-semibold mt-1 uppercase tracking-wider">
                                        <i className={`fas ${bookingData.serviceType === 'walk-in' ? 'fa-store' : bookingData.serviceType === 'mobile' ? 'fa-car' : 'fa-box'} mr-1`}></i>
                                        {bookingData.serviceType === 'walk-in' ? 'Walk-in Service' : bookingData.serviceType === 'mobile' ? 'We Come to You' : 'Mail-in Service'}
                                    </div>
                                    {bookingData.quotedPrice
                                        ? <div>
                                            <div className="font-display text-4xl font-black text-brand-500 mt-2">{bookingData.quotedPrice}</div>
                                            {isConsole && <p className="text-xs text-gray-500 font-medium mt-1">{SHOP_CLOSED ? "Fixed price · paid when it's fixed · no fix, no fee" : 'Fixed price · paid in store when you collect · no fix, no fee'}</p>}
                                          </div>
                                        : isConsole
                                        ? <div className="mt-3">
                                            <div className="font-display text-2xl font-black text-brand-500 leading-tight">Free diagnostic</div>
                                            <p className="text-xs text-gray-500 font-medium mt-1">Fixed quote before any work starts · no fix, no fee</p>
                                          </div>
                                        : <div className="mt-3">
                                            <p className="text-xs text-gray-400 font-medium mb-1">Call for an instant quote:</p>
                                            <a href={`tel:${SHOP_PHONE}`} className="font-display text-3xl font-black text-brand-500 hover:text-brand-600 transition-colors">07912 150397</a>
                                          </div>
                                    }
                                </div>
                                {/* Confidence nudge at the form */}
                                <div className={isConsole ? 'hidden' : 'bg-gray-50 border border-gray-100 rounded-xl p-3 flex items-center gap-3 mb-3'}>
                                    <div className="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-black text-sm flex-shrink-0">J</div>
                                    <p className="text-xs text-gray-500 font-medium leading-relaxed flex-1">"Done within 20 minutes... very good customer service. 10/10!" <span className="text-gray-400">— Jaipreet, Google review</span></p>
                                    <span className="text-yellow-400 text-xs whitespace-nowrap">★★★★★</span>
                                </div>
                                <form onSubmit={submitBooking} className="space-y-3">
                                    {!bookingData.model && (
                                        <input type="text" value={bookingData.model} onChange={e => setBookingData({ ...bookingData, model: e.target.value })}
                                            placeholder="Device model (e.g. Galaxy S24 Ultra, MacBook Air, PS5)" required
                                            className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                    )}
                                    {/* ADD-ONS (phone/tablet accessories — not shown for consoles) */}
                                    <div className={isConsole ? 'hidden' : 'bg-gray-50 border border-gray-100 rounded-2xl p-4'}>
                                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Add Protection — optional</div>
                                        <div className="space-y-2">
                                            {freeProtector && (
                                                <div className="flex items-center gap-3 p-3 rounded-xl border-2 border-brand-500 bg-brand-50">
                                                    <div className="text-xl">🎁</div>
                                                    <div className="flex-1">
                                                        <div className="font-bold text-brand-700 text-sm">FREE Tempered Glass Screen Protector</div>
                                                        <div className="text-xs text-gray-500 font-medium">Your offer — fitted free with this repair (worth £10)</div>
                                                    </div>
                                                    <div className="font-display font-black text-brand-600 whitespace-nowrap">£0</div>
                                                </div>
                                            )}
                                            {ADDONS.filter(a => !(freeProtector && a.id === 'screen_protector')).map(a => {
                                                const on = bookingData.addons.includes(a.id);
                                                return (
                                                    <div key={a.id} onClick={() => toggleRepairAddon(a.id)}
                                                        className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${on ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                                                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${on ? 'bg-brand-500 border-brand-500' : 'border-gray-300'}`}>
                                                            {on && <i className="fas fa-check text-white text-[10px]"></i>}
                                                        </div>
                                                        <i className={`fas ${a.icon} text-brand-500`}></i>
                                                        <div className="flex-1">
                                                            <div className="font-bold text-gray-800 text-sm">{a.label}</div>
                                                            <div className="text-xs text-gray-400 font-medium">{a.desc}</div>
                                                        </div>
                                                        <div className="font-display font-black text-gray-800 whitespace-nowrap">+£{a.price}</div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    {/* FIRST-REPAIR DISCOUNT */}
                                    {repairBase !== null && (
                                        <div onClick={() => setFirstTimer(!firstTimer)}
                                            className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${firstTimer ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                                            <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${firstTimer ? 'bg-brand-500 border-brand-500' : 'border-gray-300'}`}>
                                                {firstTimer && <i className="fas fa-check text-white text-[10px]"></i>}
                                            </div>
                                            <i className="fas fa-tag text-brand-500"></i>
                                            <div className="flex-1">
                                                <div className="font-bold text-gray-800 text-sm">This is my first repair with Windsor Express</div>
                                                <div className="text-xs text-gray-400 font-medium">10% off your repair — we confirm it's your first visit in store</div>
                                            </div>
                                            <div className="font-display font-black text-brand-600 whitespace-nowrap">−10%</div>
                                        </div>
                                    )}
                                    {firstDiscount > 0 && (
                                        <div className="flex justify-between items-center px-1">
                                            <span className="text-xs font-bold text-brand-600">🏷️ First-repair discount (10%)</span>
                                            <span className="font-bold text-brand-600">−{gbp(firstDiscount)}</span>
                                        </div>
                                    )}
                                    {repairBase !== null && (
                                        <div className="flex justify-between items-center px-1 pt-1">
                                            <span className="font-bold text-gray-500 text-sm uppercase tracking-wider">Total</span>
                                            <span className="font-display text-3xl font-black text-brand-600">{gbp(repairTotal)}</span>
                                        </div>
                                    )}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <input type="text" autoComplete="name" value={bookingData.name} onChange={e => setBookingData({ ...bookingData, name: e.target.value })} placeholder="Full name" required
                                            className="p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                        <input type="tel" inputMode="tel" autoComplete="tel" value={bookingData.phone} onChange={e => setBookingData({ ...bookingData, phone: e.target.value })} placeholder="Phone number" required
                                            className="p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                    </div>
                                    <input type="email" inputMode="email" autoComplete="email" value={bookingData.email} onChange={e => setBookingData({ ...bookingData, email: e.target.value })} placeholder="Email address" required
                                        className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                    {bookingData.serviceType === 'mobile' && (
                                        <div>
                                            <label htmlFor="visit-address" className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Where should we come?</label>
                                            <textarea id="visit-address" autoComplete="street-address" value={bookingData.address} onChange={e => setBookingData({ ...bookingData, address: e.target.value })}
                                                placeholder="Home or work address (including postcode)" required
                                                className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none min-h-[90px] font-medium placeholder-gray-300 resize-none transition-colors" />
                                            <p className="text-xs text-gray-400 font-medium mt-1.5">
                                                <i className="fas fa-info-circle text-brand-400 mr-1"></i>We cover {VISIT_AREAS}. Further away? Call us, or choose mail-in.
                                            </p>
                                        </div>
                                    )}
                                    {bookingData.serviceType !== 'mail-in' ? (
                                        <div>
                                            <label htmlFor="repair-time" className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">{bookingData.serviceType === 'mobile' ? 'Preferred visit time' : 'Preferred drop-off time'}</label>
                                            <select id="repair-time" value={bookingData.time} onChange={e => setBookingData({ ...bookingData, time: e.target.value })} required
                                                className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none bg-white font-medium text-gray-700 transition-colors">
                                                <option value="">Choose a date and time...</option>
                                                {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                            <p className="text-xs text-gray-400 font-medium mt-1.5 flex items-center gap-1">
                                                <i className="fas fa-info-circle text-brand-400"></i> This is your preferred time; we will confirm it with you after booking.
                                            </p>
                                        </div>
                                    ) : (
                                        <div>
                                            <textarea value={bookingData.address} onChange={e => setBookingData({ ...bookingData, address: e.target.value })}
                                                placeholder="Full return address (including postcode)" required
                                                className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none min-h-[90px] font-medium placeholder-gray-300 resize-none transition-colors" />
                                            <p className="text-xs text-gray-400 font-medium mt-1.5 flex items-center gap-1">
                                                <i className="fas fa-info-circle text-brand-400"></i> We'll email prepaid postage instructions after you book.
                                            </p>
                                        </div>
                                    )}
                                    {/* PAYMENT METHOD */}
                                    <div>
                                        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">How would you like to pay?</div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <button type="button" onClick={() => setBookingData({ ...bookingData, paymentMethod: 'in_store' })}
                                                className={`p-4 rounded-xl border-2 font-bold text-sm transition-all ${bookingData.paymentMethod === 'in_store' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                                <i className={`fas ${SHOP_CLOSED ? 'fa-receipt' : 'fa-store'} block text-lg mb-1`}></i>{SHOP_CLOSED ? "Pay when it's fixed" : 'Pay in store'}
                                            </button>
                                            <button type="button" disabled={repairBase === null || isConsole} onClick={() => setBookingData({ ...bookingData, paymentMethod: 'online' })}
                                                className={`p-4 rounded-xl border-2 font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed ${bookingData.paymentMethod === 'online' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                                <i className="fas fa-credit-card block text-lg mb-1"></i>Pay online
                                            </button>
                                        </div>
                                        {isConsole
                                            ? <p className="text-xs text-gray-400 font-medium mt-1.5">{SHOP_CLOSED ? "Console repairs are paid when it's fixed, after we've checked it over." : "Console repairs are paid in store when you collect, after we've checked it over."}</p>
                                            : repairBase === null && <p className="text-xs text-gray-400 font-medium mt-1.5">{SHOP_CLOSED ? "Online payment unlocks once your repair has a price — paying when it's fixed works perfectly for now." : 'Online payment unlocks once your repair has a price — pay in store works perfectly for now.'}</p>}
                                        {firstTimer && repairBase !== null && bookingData.paymentMethod === 'online' && (
                                            <p className="text-xs text-amber-600 font-semibold mt-1.5"><i className="fas fa-circle-info mr-1"></i>{SHOP_CLOSED ? `Your 10% first-repair discount comes off when you pay on completion — choose "Pay when it's fixed" to keep it.` : 'Your 10% first-repair discount is redeemed in store — choose "Pay in store" to keep it.'}</p>
                                        )}
                                    </div>
                                    <button type="submit"
                                        className="w-full bg-brand-500 hover:bg-brand-600 text-white font-display font-black text-xl py-5 rounded-xl shadow-lg transition-colors mt-1">
                                        {bookingData.paymentMethod === 'online'
                                            ? `💳 Pay ${gbp(repairTotal)} & Book`
                                            : (bookingData.serviceType === 'walk-in' ? (isConsole ? '🎮 Book My Free Diagnostic' : '🔒 Book My 30-Min Repair') : bookingData.serviceType === 'mobile' ? (isConsole ? '🎮 Book My Console Visit' : '🚗 Book My Home Visit') : '📦 Request Mail-In Repair')}
                                    </button>
                                    <p className="text-center text-xs text-gray-400 font-medium">
                                        {bookingData.paymentMethod === 'online' ? "Secure card payment via Stripe — you'll be redirected." : (SHOP_CLOSED ? (bookingData.serviceType === 'mail-in' ? "No payment now — we send you a secure payment link once it's fixed." : "No payment now — pay by card or cash when it's fixed.") : "No payment now — pay in-store on the day.")}
                                    </p>
                                    <p className="text-center text-xs text-gray-400 font-medium">
                                        Questions first? <a href={`https://wa.me/447912150397?text=${waMsg}`} target="_blank" rel="noopener noreferrer" className="text-brand-600 font-bold underline underline-offset-2 hover:text-brand-700 transition-colors">WhatsApp us</a> — we reply fast.
                                    </p>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            );
            // ── SELL / TRADE-IN PAGE ──
            const renderSellPage = () => (
                <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl overflow-hidden fade-in relative">
                    {isSellSubmitting && (
                        <div className="absolute inset-0 bg-white/90 z-50 flex flex-col items-center justify-center">
                            <div className="w-14 h-14 border-4 border-gray-200 border-t-gray-800 rounded-full animate-spin mb-4"></div>
                            <p className="font-bold text-gray-700">Sending your request...</p>
                        </div>
                    )}
                    <div className="bg-gray-900 p-8 md:p-10 text-center relative overflow-hidden">
                        <div className="absolute inset-0 opacity-10" style={{ background: "radial-gradient(circle at 50% 50%, #10b981 0%, transparent 65%)" }}></div>
                        <div className="relative">
                            <div className="text-6xl mb-3">💸</div>
                            <h2 className="font-display text-5xl font-black text-white mb-2">Sell or Trade In</h2>
                            <p className="text-gray-400 font-medium">Instant cash for your old device — or put its value toward any phone we sell</p>
                        </div>
                    </div>
                    <div className="p-8">
                        <form onSubmit={submitSell} className="space-y-5">
                            {/* CASH vs TRADE-IN */}
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">What would you like?</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { val: 'cash',  icon: '💷', label: 'Cash in hand',    sub: 'We pay you on the spot' },
                                        { val: 'trade', icon: '🔁', label: 'Trade-in credit', sub: 'Money off any phone we sell' }
                                    ].map(({ val, icon, label, sub }) => (
                                        <div key={val} onClick={() => setSellData({ ...sellData, intent: val })}
                                            className={`cursor-pointer rounded-2xl p-4 text-center border-2 transition-all ${sellData.intent === val ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 hover:border-gray-400 bg-white'}`}>
                                            <div className="text-3xl mb-2">{icon}</div>
                                            <div className="font-bold text-sm">{label}</div>
                                            <div className="text-xs font-medium mt-0.5 text-gray-400">{sub}</div>
                                        </div>
                                    ))}
                                </div>
                                {sellData.intent === 'trade' && (
                                    <a href="/phones-for-sale-windsor.html"
                                        className="block mt-3 w-full text-center text-sm font-bold text-brand-600 bg-brand-50 hover:bg-brand-100 border border-brand-100 rounded-xl py-3 transition-colors">
                                        Browse the phones you could trade against →
                                    </a>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">What are you {sellData.intent === 'trade' ? 'trading in' : 'selling'}?</label>
                                <input type="text" value={sellData.device} onChange={e => setSellData({ ...sellData, device: e.target.value })}
                                    placeholder="e.g. iPhone 13 Pro 128GB, Samsung S22 256GB" required
                                    className="w-full p-4 border-2 border-gray-200 focus:border-gray-800 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Condition</label>
                                <div className="grid grid-cols-3 gap-3">
                                    {[
                                        { val: 'Flawless',     label: 'Flawless',  sub: 'Looks brand new', icon: '✨' },
                                        { val: 'Good',         label: 'Good',      sub: 'Minor wear',      icon: '👍' },
                                        { val: 'Poor/Broken',  label: 'Broken',    sub: 'Cracked / dead',  icon: '💔' }
                                    ].map(({ val, label, sub, icon }) => (
                                        <div key={val} onClick={() => setSellData({ ...sellData, condition: val })}
                                            className={`cursor-pointer rounded-2xl p-4 text-center border-2 transition-all ${sellData.condition === val ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 hover:border-gray-400 bg-white'}`}>
                                            <div className="text-3xl mb-2">{icon}</div>
                                            <div className="font-bold text-sm">{label}</div>
                                            <div className={`text-xs font-medium mt-0.5 ${sellData.condition === val ? 'text-gray-400' : 'text-gray-400'}`}>{sub}</div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <hr className="border-gray-100" />
                            <div className="grid grid-cols-2 gap-3">
                                <input type="text" value={sellData.name} onChange={e => setSellData({ ...sellData, name: e.target.value })} placeholder="Full name" required
                                    className="p-4 border-2 border-gray-200 focus:border-gray-800 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                <input type="tel" value={sellData.phone} onChange={e => setSellData({ ...sellData, phone: e.target.value })} placeholder="Phone number" required
                                    className="p-4 border-2 border-gray-200 focus:border-gray-800 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                            </div>
                            <input type="email" value={sellData.email} onChange={e => setSellData({ ...sellData, email: e.target.value })} placeholder="Email address" required
                                className="w-full p-4 border-2 border-gray-200 focus:border-gray-800 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                            <button type="submit"
                                className="w-full bg-gray-900 hover:bg-black text-white font-display font-black text-xl py-5 rounded-xl shadow-lg transition-colors">
                                {sellData.intent === 'trade' ? '🔁 Get My Trade-In Value' : '💰 Get My Cash Quote'}
                            </button>
                            <p className="text-center text-xs text-gray-400 font-medium">
                                {sellData.intent === 'trade'
                                    ? "We'll call or email you within a few hours with your trade-in value — ready to put toward any phone in our shop."
                                    : "We'll call or email you within a few hours with your offer."}
                            </p>
                        </form>
                    </div>
                </div>
            );
            // ── SHOP (buy a phone) ──
            const conditionBadge = (c) => {
                const value = String(c || '').toLowerCase();
                if (value === 'new') return 'bg-brand-100 text-brand-700';
                if (value.includes('like new') || value.includes('a+')) return 'bg-blue-100 text-blue-700';
                if (value.includes('excellent')) return 'bg-indigo-100 text-indigo-700';
                if (value.includes('good')) return 'bg-amber-100 text-amber-700';
                return 'bg-gray-100 text-gray-600';
            };
            // Homepage picks: a spread across the price range (up to 6) rather than
            // just the three cheapest handsets, and lowest-grade stock is left for the shop page.
            const featuredPhones = (list) => {
                const decent = list.filter(ph => !/grade\s*[d-f]\b|faulty|spares/i.test(String(ph.condition || '')));
                const pool = (decent.length >= 3 ? decent : list).slice().sort((a, b) => phonePricingFor(a).current - phonePricingFor(b).current);
                if (pool.length <= 6) return pool;
                const picks = [];
                for (let i = 0; i < 6; i++) picks.push(pool[Math.round(i * (pool.length - 1) / 5)]);
                return picks.filter((ph, i, arr) => arr.indexOf(ph) === i);
            };
            const phoneGridClass = (count) => count <= 1
                ? 'grid gap-6 max-w-sm mx-auto'
                : count === 2
                    ? 'grid sm:grid-cols-2 gap-6 max-w-3xl mx-auto'
                    : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-6';
            const renderShop = () => (
                <div className="max-w-6xl mx-auto fade-in">
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center gap-2 bg-brand-50 border border-brand-100 text-brand-700 text-sm font-bold px-4 py-2 rounded-full mb-5">
                            <i className="fas fa-mobile-screen-button"></i> Refurbished & unlocked · 3-year warranty
                        </div>
                        <h2 className="font-display text-5xl md:text-6xl font-black text-gray-900 mb-2">Buy a Phone</h2>
                        <p className="text-gray-500 font-medium text-lg">See the complete handset, compare the details and reserve in a few taps.</p>
                        <div className="mt-5 flex items-center justify-center gap-x-5 gap-y-2 flex-wrap text-xs font-bold text-gray-500">
                            <span><i className="fas fa-circle-check text-brand-500 mr-1.5"></i>3-year phone warranty</span>
                            <span><i className="fas fa-lock-open text-brand-500 mr-1.5"></i>Unlocked</span>
                            <span><i className="fas fa-clipboard-check text-brand-500 mr-1.5"></i>Fully tested</span>
                            {SHOP_CLOSED
                                ? <span><i className="fas fa-truck-fast text-brand-500 mr-1.5"></i>Tracked UK delivery</span>
                                : <span><i className="fas fa-store text-brand-500 mr-1.5"></i>Reserve &amp; pay on collection</span>}
                        </div>
                    </div>
                    {/* TRADE-IN STRIP */}
                    <div className="max-w-3xl mx-auto mb-10 bg-gray-900 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 relative overflow-hidden shadow-lg">
                        <div className="absolute top-0 right-0 w-64 h-64 opacity-[0.08]" style={{ background: "radial-gradient(circle, #10b981 0%, transparent 70%)", transform: "translate(30%, -30%)" }}></div>
                        <div className="text-center sm:text-left relative">
                            <div className="text-brand-400 font-bold text-xs uppercase tracking-widest mb-1">🔁 Trade-ins welcome</div>
                            <p className="text-white font-bold">Got an old phone? Trade it in and pay less on any handset below.</p>
                        </div>
                        <button onClick={() => { track('shop_tradein_click'); goSell('trade'); }}
                            className="relative flex-shrink-0 bg-brand-500 hover:bg-brand-600 text-white font-black px-6 py-3 rounded-xl transition-colors text-sm shadow">
                            Value my trade-in →
                        </button>
                    </div>
                    {phonesLoading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="w-12 h-12 border-4 border-brand-100 border-t-brand-500 rounded-full animate-spin mb-4"></div>
                            <p className="font-bold text-gray-400">Loading phones...</p>
                        </div>
                    ) : phones.length === 0 ? (
                        <div className="max-w-md mx-auto text-center bg-white rounded-3xl border border-gray-100 shadow-sm p-10">
                            <div className="text-5xl mb-4">📱</div>
                            <h3 className="font-display text-3xl font-black text-gray-900 mb-2">Fresh Stock Incoming</h3>
                            <p className="text-gray-500 font-medium mb-6">We're updating our range right now. Call or message us for what's in stock today.</p>
                            <a href={`tel:${SHOP_PHONE}`} className="inline-block bg-brand-500 hover:bg-brand-600 text-white font-black px-6 py-3 rounded-xl transition-colors">Call 07912 150397</a>
                        </div>
                    ) : (
                        <div className={phoneGridClass(phones.length)}>
                            {phones.map(ph => (
                                <button type="button" key={ph.id}
                                    aria-label={`View ${ph.name}${ph.storage ? ` ${ph.storage}` : ''} for ${gbp(phonePricingFor(ph).current)}`}
                                    className="funnel-card group w-full text-left border-gray-200 bg-white rounded-3xl overflow-hidden flex flex-col"
                                    onClick={() => openBuy(ph)}>
                                    <div className="h-64 md:h-72 bg-gradient-to-b from-gray-50 to-white flex items-center justify-center overflow-hidden relative border-b border-gray-100">
                                        <PhoneImage phone={ph} />
                                        {phonePricingFor(ph).onSale && (
                                            <span className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-black uppercase tracking-wide px-3 py-1.5 rounded-full shadow-lg">
                                                Sale · {phonePricingFor(ph).percent}% off
                                            </span>
                                        )}
                                        <span className="absolute top-3 right-3 bg-white/90 border border-gray-200 text-gray-700 text-[10px] font-black uppercase tracking-wide px-2.5 py-1.5 rounded-full shadow-sm">
                                            {Number(ph.stock) === 1 ? 'Last one' : 'In stock'}
                                        </span>
                                    </div>
                                    <div className="p-5 flex flex-col flex-1">
                                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                                            {ph.condition && <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${conditionBadge(ph.condition)}`}>{ph.condition}</span>}
                                            {ph.storage && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{ph.storage}</span>}
                                            {ph.color && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{ph.color}</span>}
                                        </div>
                                        <h3 className="font-display text-2xl font-black text-gray-900 leading-tight">{ph.name}</h3>
                                        {ph.description && <p className="text-gray-400 text-sm font-medium mt-1 mb-3 line-clamp-2">{ph.description}</p>}
                                        <PhoneSoftware phone={ph} />
                                        <PhoneConditionDetails phone={ph} />
                                        <div className="grid grid-cols-2 gap-2 mt-4 text-[11px] font-bold text-gray-500">
                                            <span><i className="fas fa-circle-check text-brand-500 mr-1"></i>3-year warranty</span>
                                            <span><i className="fas fa-lock-open text-brand-500 mr-1"></i>Unlocked</span>
                                        </div>
                                        <div className="mt-auto flex items-center justify-between pt-3">
                                            <PhoneSalePrice phone={ph} />
                                            <span className="bg-brand-500 group-hover:bg-brand-600 text-white font-black px-5 py-2.5 rounded-xl text-sm shadow">View &amp; reserve →</span>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            );
            // ── CHECKOUT (phone purchase) ──
            const renderCheckout = () => {
                if (!selectedPhone) return null;
                const ph = selectedPhone;
                return (
                    <div className="max-w-2xl mx-auto bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden fade-in relative">
                        {isBuying && (
                            <div className="absolute inset-0 bg-white/90 z-50 flex flex-col items-center justify-center">
                                <div className="w-14 h-14 border-4 border-brand-100 border-t-brand-500 rounded-full animate-spin mb-4"></div>
                                <p className="font-bold text-gray-700">Processing your order...</p>
                            </div>
                        )}
                        <div className="bg-gray-50 border-b border-gray-100 p-5 flex items-center justify-between">
                            <h3 className="font-display text-2xl font-black text-gray-900">Checkout</h3>
                            <button onClick={() => setView('shop')} className="text-sm text-gray-400 font-semibold hover:text-brand-500 transition-colors">
                                <i className="fas fa-arrow-left text-xs mr-1"></i> Back to shop
                            </button>
                        </div>
                        <div className="p-6 md:p-8">
                            {/* Phone summary */}
                            <div className="flex gap-4 items-center bg-gradient-to-br from-brand-50 to-green-50 border border-brand-100 rounded-2xl p-4 mb-5">
                                <div className="w-20 h-20 bg-white rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 border border-brand-100">
                                    <PhoneImage phone={ph} compact eager />
                                </div>
                                <div className="flex-1">
                                    <div className="font-display text-2xl font-black text-gray-900 leading-tight">{ph.name}</div>
                                    <div className="text-xs text-gray-500 font-semibold mt-0.5">{[ph.storage, ph.color, ph.condition].filter(Boolean).join(' · ')}</div>
                                </div>
                                <PhoneSalePrice phone={ph} compact />
                            </div>
                            <PhoneConditionDetails phone={ph} />
                            <div className="grid grid-cols-3 gap-2 mb-5 text-center text-[10px] sm:text-xs font-bold text-gray-600">
                                <div className="bg-gray-50 border border-gray-100 rounded-xl px-2 py-2.5"><i className="fas fa-shield-halved text-brand-500 block mb-1"></i>3-year phone warranty</div>
                                <div className="bg-gray-50 border border-gray-100 rounded-xl px-2 py-2.5"><i className="fas fa-lock-open text-brand-500 block mb-1"></i>Unlocked</div>
                                <div className="bg-gray-50 border border-gray-100 rounded-xl px-2 py-2.5"><i className="fas fa-clipboard-check text-brand-500 block mb-1"></i>Fully tested</div>
                            </div>
                            <a href={`https://wa.me/447912150397?text=${waMsg}`} target="_blank" rel="noopener noreferrer"
                                className="mb-5 flex items-center justify-center gap-2 bg-[#25D366] hover:opacity-90 text-white text-sm font-black px-4 py-3 rounded-xl transition-opacity">
                                <i className="fab fa-whatsapp text-lg"></i> Ask about this phone on WhatsApp
                            </a>
                            <PhoneSoftware phone={ph} showSource />
                            <form onSubmit={submitPurchase} className="space-y-4">
                                {/* ADD-ONS */}
                                <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4">
                                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Add Protection — optional</div>
                                    <div className="space-y-2">
                                        {ADDONS.map(a => {
                                            const on = purchaseData.addons.includes(a.id);
                                            return (
                                                <div key={a.id} onClick={() => toggleBuyAddon(a.id)}
                                                    className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${on ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
                                                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${on ? 'bg-brand-500 border-brand-500' : 'border-gray-300'}`}>
                                                        {on && <i className="fas fa-check text-white text-[10px]"></i>}
                                                    </div>
                                                    <i className={`fas ${a.icon} text-brand-500`}></i>
                                                    <div className="flex-1">
                                                        <div className="font-bold text-gray-800 text-sm">{a.label}</div>
                                                        <div className="text-xs text-gray-400 font-medium">{a.desc}</div>
                                                    </div>
                                                    <div className="font-display font-black text-gray-800 whitespace-nowrap">+£{a.price}</div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                                {/* TRADE-IN */}
                                <div className={`rounded-2xl border-2 p-4 transition-all ${purchaseData.tradeIn ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white'}`}>
                                    <div onClick={() => setPurchaseData(p => ({ ...p, tradeIn: !p.tradeIn }))} className="flex items-center gap-3 cursor-pointer">
                                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${purchaseData.tradeIn ? 'bg-brand-500 border-brand-500' : 'border-gray-300'}`}>
                                            {purchaseData.tradeIn && <i className="fas fa-check text-white text-[10px]"></i>}
                                        </div>
                                        <i className="fas fa-arrows-rotate text-brand-500"></i>
                                        <div className="flex-1">
                                            <div className="font-bold text-gray-800 text-sm">Trade in my old phone</div>
                                            <div className="text-xs text-gray-400 font-medium">Get money off — we'll value it and deduct it from what you pay</div>
                                        </div>
                                    </div>
                                    {purchaseData.tradeIn && (
                                        <div className="mt-3 space-y-3 fade-in">
                                            <input type="text" value={purchaseData.tradeDevice} onChange={e => setPurchaseData({ ...purchaseData, tradeDevice: e.target.value })}
                                                placeholder="Your old phone (e.g. iPhone 11 64GB)" required
                                                className="w-full p-3.5 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 bg-white transition-colors" />
                                            <select value={purchaseData.tradeCondition} onChange={e => setPurchaseData({ ...purchaseData, tradeCondition: e.target.value })} required
                                                className="w-full p-3.5 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none bg-white font-medium text-gray-700 transition-colors">
                                                <option value="">Condition...</option>
                                                <option>Flawless — looks brand new</option>
                                                <option>Good — minor wear</option>
                                                <option>Poor / Broken</option>
                                            </select>
                                            <p className="text-xs text-gray-500 font-medium flex items-start gap-1.5">
                                                <i className="fas fa-info-circle text-brand-400 mt-0.5"></i>
                                                <span>We'll confirm your trade-in value before you pay the difference. If you pay online now, the trade-in value is refunded once we receive your old phone.</span>
                                            </p>
                                        </div>
                                    )}
                                </div>
                                {/* FULFILMENT */}
                                <div>
                                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">How do you want it?</div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button type="button" disabled={SHOP_CLOSED} onClick={() => setFulfillment('collect')}
                                            className={`p-4 rounded-xl border-2 font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed ${purchaseData.fulfillment === 'collect' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                            <i className="fas fa-store block text-lg mb-1"></i>Collect in store<span className="block text-xs font-medium text-gray-400 mt-0.5">{SHOP_CLOSED ? 'Shop temporarily closed' : 'Free'}</span>
                                        </button>
                                        <button type="button" onClick={() => setFulfillment('postage')}
                                            className={`p-4 rounded-xl border-2 font-bold text-sm transition-all ${purchaseData.fulfillment === 'postage' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                            <i className="fas fa-truck-fast block text-lg mb-1"></i>UK Postage<span className="block text-xs font-medium text-gray-400 mt-0.5">+{gbp(POSTAGE_FEE)} tracked</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <input type="text" value={purchaseData.name} onChange={e => setPurchaseData({ ...purchaseData, name: e.target.value })} placeholder="Full name" required
                                        className="p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                    <input type="tel" value={purchaseData.phone} onChange={e => setPurchaseData({ ...purchaseData, phone: e.target.value })} placeholder="Phone number" required
                                        className="p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                </div>
                                <input type="email" value={purchaseData.email} onChange={e => setPurchaseData({ ...purchaseData, email: e.target.value })} placeholder="Email address" required
                                    className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none font-medium placeholder-gray-300 transition-colors" />
                                {purchaseData.fulfillment === 'postage' && (
                                    <textarea value={purchaseData.address} onChange={e => setPurchaseData({ ...purchaseData, address: e.target.value })}
                                        placeholder="Full delivery address (including postcode)" required
                                        className="w-full p-4 border-2 border-gray-200 focus:border-brand-500 rounded-xl outline-none min-h-[90px] font-medium placeholder-gray-300 resize-none transition-colors" />
                                )}
                                {/* TOTAL */}
                                <div className="bg-gray-50 rounded-2xl p-4 space-y-1.5 text-sm font-medium text-gray-500">
                                    <div className="flex justify-between"><span>{ph.name}</span><span>{gbp(phonePricingFor(ph).current)}</span></div>
                                    {purchaseData.addons.map(id => { const a = ADDONS.find(x => x.id === id); return <div key={id} className="flex justify-between"><span>{a.label}</span><span>{gbp(a.price)}</span></div>; })}
                                    {buyPostage > 0 && <div className="flex justify-between"><span>UK tracked postage</span><span>{gbp(buyPostage)}</span></div>}
                                    {purchaseData.tradeIn && purchaseData.tradeDevice && (
                                        <div className="flex justify-between text-brand-600"><span>🔁 Trade-in: {purchaseData.tradeDevice}</span><span className="font-bold">value confirmed</span></div>
                                    )}
                                    <div className="flex justify-between pt-2 border-t border-gray-200 text-gray-900"><span className="font-display text-xl font-black uppercase">Total</span><span className="font-display text-2xl font-black text-brand-600">{gbp(buyTotal)}</span></div>
                                    {purchaseData.tradeIn && purchaseData.tradeDevice && (
                                        <p className="text-xs text-gray-400 pt-1">Your trade-in value will be deducted from this total once we've checked your old phone.</p>
                                    )}
                                </div>
                                {/* PAYMENT */}
                                <div>
                                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">How would you like to pay?</div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button type="button" aria-pressed={purchaseData.paymentMethod === 'online'} onClick={() => setPurchaseData({ ...purchaseData, paymentMethod: 'online' })}
                                            className={`relative p-4 rounded-xl border-2 font-bold text-sm transition-all ${purchaseData.paymentMethod === 'online' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-brand-500 text-white text-[9px] uppercase tracking-wide px-2 py-0.5 rounded-full">
                                                {purchaseData.paymentMethod === 'online' ? 'Selected' : 'Pay online'}
                                            </span>
                                            <i className="fas fa-lock block text-lg mb-1"></i>Pay online with Stripe
                                            <span className="block text-[10px] font-semibold text-gray-400 mt-1">
                                                {purchaseData.paymentMethod === 'online' ? 'Selected · continue below' : 'Select secure checkout'}
                                            </span>
                                        </button>
                                        <button type="button" aria-pressed={purchaseData.paymentMethod === 'in_store'} disabled={purchaseData.fulfillment === 'postage'} onClick={() => setPurchaseData({ ...purchaseData, paymentMethod: 'in_store' })}
                                            className={`p-4 rounded-xl border-2 font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed ${purchaseData.paymentMethod === 'in_store' ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                                            <i className="fas fa-store block text-lg mb-1"></i>Reserve only
                                            <span className="block text-[10px] font-semibold text-gray-400 mt-1">Pay on collection</span>
                                        </button>
                                    </div>
                                    {purchaseData.fulfillment === 'postage' && <p className="text-xs text-gray-400 font-medium mt-1.5">Posted orders are paid online so we can ship straight away.</p>}
                                </div>
                                <button type="submit" disabled={isBuying}
                                    className="w-full bg-brand-500 hover:bg-brand-600 disabled:opacity-70 disabled:cursor-wait text-white font-display font-black text-xl py-5 rounded-xl shadow-lg transition-colors">
                                    {isBuying
                                        ? 'Opening secure checkout…'
                                        : purchaseData.paymentMethod === 'online'
                                            ? `Continue to Stripe · ${gbp(buyTotal)}`
                                            : 'Reserve & Pay on Collection'}
                                </button>
                                <p className="text-center text-xs text-gray-400 font-medium">
                                    {purchaseData.paymentMethod === 'online'
                                        ? "Tap the green button to open Stripe's secure payment page. Windsor Express never sees or stores your card details."
                                        : "No payment now. We'll confirm the reservation before you collect."}
                                </p>
                            </form>
                        </div>
                    </div>
                );
            };
            // ── CONFIRMATION SCREEN (replaces alert popups) ──
            const renderConfirmation = () => {
                const c = confirmation || { kind: 'payment', heading: 'All Done!' };
                const next = c.next || ["We've emailed your confirmation", "We'll be in touch shortly", "Any questions? Call or WhatsApp us any time"];
                return (
                    <div className="max-w-xl mx-auto bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden fade-in">
                        <div className="bg-gradient-to-br from-brand-500 to-brand-600 p-8 text-center text-white">
                            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                                <i className="fas fa-check"></i>
                            </div>
                            <h2 className="font-display text-5xl font-black">{c.heading}</h2>
                        </div>
                        <div className="p-6 md:p-8">
                            {c.summary && (
                                <div className="bg-gradient-to-br from-brand-50 to-green-50 border border-brand-100 rounded-2xl p-5 text-center mb-6">
                                    <div className="font-display text-xl font-black text-gray-900 leading-tight">{c.summary}</div>
                                    {c.detail && <div className="text-xs text-gray-400 font-semibold mt-1 uppercase tracking-wider">{c.detail}</div>}
                                    {c.total && <div className="font-display text-3xl font-black text-brand-500 mt-2">{c.total}</div>}
                                    {c.freebie && <div className="mt-3 inline-block bg-white border border-brand-200 text-brand-700 text-xs font-bold px-3 py-1.5 rounded-full">🎁 FREE screen protector included</div>}
                                    {c.tradeNote && <p className="text-xs text-gray-500 font-medium mt-3 leading-relaxed">{c.tradeNote}</p>}
                                </div>
                            )}
                            <div className="mb-6">
                                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">What happens next</div>
                                <div className="space-y-2.5">
                                    {next.map((s, i) => (
                                        <div key={i} className="flex items-start gap-3">
                                            <div className="w-6 h-6 bg-brand-50 text-brand-600 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 mt-0.5">{i + 1}</div>
                                            <p className="text-sm text-gray-600 font-medium leading-relaxed">{s}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <a href={REWARDS_URL} onClick={() => track('rewards_click', { source: 'confirmation' })}
                                className="flex items-center gap-3 bg-brand-50 border border-brand-100 rounded-2xl p-4 mb-5">
                                <i className="fas fa-gift text-brand-500 text-xl"></i>
                                <span className="flex-1 text-left">
                                    <span className="block font-bold text-gray-900 text-sm">Earn points on this — get your loyalty card</span>
                                    <span className="block text-xs text-gray-500 font-medium">1 point per £1 · £7 off every 100 points</span>
                                </span>
                                <i className="fas fa-arrow-right text-brand-500 text-sm"></i>
                            </a>
                            <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 text-center mb-5">
                                <div className="font-bold text-gray-900 text-sm mb-0.5">Windsor Express</div>
                                <p className="text-gray-500 text-xs font-medium">{SHOP_CLOSED ? 'We come to you · same prices · 12-month warranty' : 'Queen Annes Court, 3 Peascod St, Windsor SL4 1DG'}</p>
                                <p className="text-gray-400 text-xs font-medium mt-0.5">{SHOP_CLOSED ? 'Our Windsor shop is temporarily closed' : 'Mon–Sat 10am–8pm · Sun 10:30am–7pm'}</p>
                                <div className="flex justify-center gap-2 mt-3 flex-wrap">
                                    <a href={`tel:${SHOP_PHONE}`} className="bg-gray-900 hover:bg-black text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors">
                                        <i className="fas fa-phone mr-1.5"></i>Call us
                                    </a>
                                    <a href="https://wa.me/447912150397" target="_blank" rel="noopener noreferrer" className="bg-[#25D366] hover:opacity-90 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-opacity">
                                        <i className="fab fa-whatsapp mr-1.5"></i>WhatsApp
                                    </a>
                                    {!SHOP_CLOSED && <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer" className="bg-white border border-gray-200 hover:border-brand-500 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-xl transition-colors">
                                        <i className="fas fa-location-dot mr-1.5 text-brand-500"></i>Directions
                                    </a>}
                                </div>
                            </div>
                            <button onClick={goHome} className="w-full bg-brand-500 hover:bg-brand-600 text-white font-display font-black text-xl py-4 rounded-xl shadow-lg transition-colors">
                                Back to Home
                            </button>
                            {c.kind !== 'sell' && (
                                <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer"
                                    className="block text-center text-xs font-bold text-gray-400 hover:text-brand-600 transition-colors mt-4">
                                    Happy with us? <span className="underline underline-offset-2">Leave us a Google review</span> ⭐ — it helps a small business massively
                                </a>
                            )}
                        </div>
                    </div>
                );
            };
            // ── RENDER ──
            return (
                <div className="min-h-screen flex flex-col">
                    {/* WhatsApp */}
                    <a href={`https://wa.me/447912150397?text=${waMsg}`} target="_blank" rel="noopener noreferrer" className="whatsapp-btn">
                        <i className="fab fa-whatsapp"></i>
                    </a>
                    {/* Mobile bottom bar — the only fixed bar on the homepage (site-common's call bar is skipped here) */}
                    <div className="mobile-cta-bar" style={{ display: 'none' }}>
                        <a href={`tel:${SHOP_PHONE}`} aria-label="Call Windsor Express" className="mobile-cta-item bg-gray-100 text-gray-900">
                            <i className="fas fa-phone"></i><span>Call</span>
                        </a>
                        <a href={`https://wa.me/447912150397?text=${waMsg}`} target="_blank" rel="noopener noreferrer" className="mobile-cta-item bg-[#25D366] text-white">
                            <i className="fab fa-whatsapp"></i><span>WhatsApp</span>
                        </a>
                        <button onClick={() => { track('mobile_bar_click', { to: 'repair' }); resetForms(); setView('booking'); window.scrollTo(0, 0); }} className="mobile-cta-item bg-brand-500 text-white">
                            <i className="fas fa-screwdriver-wrench"></i><span>Repair</span>
                        </button>
                        <a href="/phones-for-sale-windsor.html" onClick={() => track('mobile_bar_click', { to: 'shop' })} className="mobile-cta-item bg-gray-900 text-white">
                            <i className="fas fa-mobile-screen-button"></i><span>Buy Phone</span>
                        </a>
                    </div>
                    {/* Mobile menu sheet */}
                    {menuOpen && (
                        <div className="md:hidden fixed inset-0 z-[70] fade-in" role="dialog" aria-modal="true" aria-label="Menu">
                            <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)}></div>
                            <div className="absolute top-0 left-0 right-0 bg-white rounded-b-3xl shadow-2xl p-4 pb-5 max-h-[92vh] overflow-y-auto">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="font-display text-2xl font-black tracking-tight">WINDSOR <span className="text-brand-500">EXPRESS</span></span>
                                    <button onClick={() => setMenuOpen(false)} aria-label="Close menu" className="w-11 h-11 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center">
                                        <i className="fas fa-times"></i>
                                    </button>
                                </div>
                                <a href={REWARDS_URL} onClick={() => track('rewards_click', { source: 'mobile_menu' })}
                                    className="flex items-center gap-3 bg-brand-500 text-white rounded-2xl p-4 mb-3">
                                    <i className="fas fa-gift text-2xl"></i>
                                    <span className="flex-1">
                                        <span className="block font-black">Rewards — get your loyalty card</span>
                                        <span className="block text-xs text-white/80 font-medium">1 point per £1 · £7 off every 100 points</span>
                                    </span>
                                    <i className="fas fa-arrow-right"></i>
                                </a>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        { icon: 'fa-screwdriver-wrench',   label: 'Book a Repair',    onClick: () => { setMenuOpen(false); resetForms(); setView('booking'); window.scrollTo(0, 0); } },
                                        { icon: 'fa-gamepad',              label: 'Console Repair',   onClick: () => openConsole('', 'mobile_menu') },
                                        { icon: 'fa-mobile-screen-button', label: 'Buy a Phone',      onClick: () => { window.location.href = '/phones-for-sale-windsor.html'; } },
                                        { icon: 'fa-arrows-rotate',        label: 'Sell / Trade-In',  onClick: () => { setMenuOpen(false); goSell('cash'); } }
                                    ].map(({ icon, label, onClick }) => (
                                        <button key={label} onClick={onClick} className="flex items-center gap-2.5 border-2 border-gray-200 rounded-2xl p-3.5 text-left font-bold text-sm text-gray-900 min-h-[56px]">
                                            <i className={`fas ${icon} text-brand-500 w-5 text-center`}></i>{label}
                                        </button>
                                    ))}
                                </div>
                                <div className={`grid ${SHOP_CLOSED ? 'grid-cols-2' : 'grid-cols-3'} gap-2 mt-2`}>
                                    <a href={`tel:${SHOP_PHONE}`} className="flex flex-col items-center gap-1 bg-gray-100 rounded-2xl py-3 text-xs font-bold text-gray-900"><i className="fas fa-phone text-brand-600"></i>Call</a>
                                    <a href={`https://wa.me/447912150397?text=${waMsg}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 bg-gray-100 rounded-2xl py-3 text-xs font-bold text-gray-900"><i className="fab fa-whatsapp text-brand-600"></i>WhatsApp</a>
                                    {!SHOP_CLOSED && <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-1 bg-gray-100 rounded-2xl py-3 text-xs font-bold text-gray-900"><i className="fas fa-location-dot text-brand-600"></i>Directions</a>}
                                </div>
                                <p className="text-center text-xs text-gray-400 font-medium mt-3">{SHOP_CLOSED ? 'Shop temporarily closed · we come to you' : '3 Peascod St, Windsor SL4 1DG · Mon–Sat 10–8 · Sun 10:30–7'}</p>
                            </div>
                        </div>
                    )}
                    {/* Timed mobile offer banner */}
                    {showMobileOffer && view === 'home' && (
                        <div className="md:hidden fixed left-3 right-3 z-[60] slide-up-in" style={{ bottom: '84px' }}>
                            <div className="bg-gray-900 text-white rounded-2xl shadow-2xl p-4 flex items-center gap-3">
                                <div className="text-2xl">🎁</div>
                                <div className="flex-1">
                                    <div className="font-bold text-sm leading-tight">Free screen protector</div>
                                    <div className="text-xs text-gray-400 font-medium">with any repair booked online today</div>
                                </div>
                                <button onClick={() => claimOffer('mobile_banner')} className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-black px-4 py-2.5 rounded-xl transition-colors whitespace-nowrap">
                                    Claim
                                </button>
                                <button onClick={() => setShowMobileOffer(false)} className="text-gray-500 hover:text-gray-300 px-1 transition-colors" aria-label="Dismiss">
                                    <i className="fas fa-times"></i>
                                </button>
                            </div>
                        </div>
                    )}
                    {/* Exit intent popup */}
                    {showExit && (
                        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4 fade-in">
                            <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl">
                                <div className="bg-gradient-to-br from-brand-500 to-brand-600 p-7 text-center text-white relative">
                                    <button onClick={() => setShowExit(false)} className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors">
                                        <i className="fas fa-times text-lg"></i>
                                    </button>
                                    <div className="text-5xl mb-3">🎁</div>
                                    <h2 className="font-display text-4xl font-black">Before You Go...</h2>
                                </div>
                                <div className="p-8 text-center">
                                    <h3 className="font-display text-3xl font-black text-gray-900 mb-3">Free <span className="text-brand-500">Screen Protector</span></h3>
                                    <p className="text-gray-500 font-medium mb-7 text-sm leading-relaxed">Book a repair today and we'll fit a premium tempered glass protector (worth £10) for free — applied automatically when you book.</p>
                                    <div className="space-y-3">
                                        <button onClick={() => claimOffer('exit_popup')}
                                            className="w-full bg-brand-500 hover:bg-brand-600 text-white font-black py-4 rounded-xl shadow-lg transition-colors">
                                            Claim Offer & Book Now
                                        </button>
                                        <button onClick={() => setShowExit(false)} className="w-full text-gray-400 font-medium py-2 hover:text-gray-600 transition-colors text-sm">
                                            No thanks, I'll pass
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                    {/* NAV */}
                    <nav className="glass sticky top-0 z-50 border-b border-gray-100 shadow-sm">
                        <div className="max-w-7xl mx-auto px-3 md:px-4 flex justify-between h-14 md:h-20 items-center gap-2">
                            <div onClick={goHome} className="flex items-center cursor-pointer group min-w-0">
                                <div className="w-8 h-8 md:w-9 md:h-9 bg-brand-500 rounded-lg flex items-center justify-center text-white mr-2 md:mr-2.5 shadow group-hover:scale-105 transition-transform flex-shrink-0">
                                    <i className="fas fa-bolt text-sm"></i>
                                </div>
                                {/* Stacked wordmark on phones so Rewards + Book fit beside it without wrapping */}
                                <span className="font-display text-[17px] leading-[0.92] sm:text-2xl sm:leading-none font-black tracking-tight whitespace-nowrap">WINDSOR<br className="sm:hidden" /><span className="hidden sm:inline"> </span><span className="text-brand-500">EXPRESS</span></span>
                            </div>
                            <div className="flex items-center gap-1.5 md:gap-4 flex-shrink-0">
                                <a href={`tel:${SHOP_PHONE}`} className="hidden lg:flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-gray-900 transition-colors">
                                    <i className="fas fa-phone text-brand-500 text-xs"></i> 07912 150397
                                </a>
                                <a href="/phones-for-sale-windsor.html" className="hidden md:block text-gray-500 font-bold hover:text-gray-900 transition-colors text-sm px-3 py-2">
                                    Buy a Phone
                                </a>
                                <button onClick={() => goSell('cash')} className="hidden md:block text-gray-500 font-bold hover:text-gray-900 transition-colors text-sm px-3 py-2">
                                    Sell / Trade-In
                                </button>
                                <button onClick={() => openConsole('', 'nav')} className="hidden md:block text-gray-500 font-bold hover:text-gray-900 transition-colors text-sm px-3 py-2">
                                    Console Repair
                                </button>
                                {/* Loyalty: visible at every width (was desktop-only) */}
                                <a href={REWARDS_URL} onClick={() => track('rewards_click', { source: 'nav' })} aria-label="Windsor Express Rewards loyalty card"
                                    className="flex items-center gap-1.5 border-2 border-brand-500 text-brand-700 hover:bg-brand-50 font-black px-2.5 md:px-4 h-10 rounded-full transition-colors text-xs md:text-sm whitespace-nowrap">
                                    <i className="fas fa-gift"></i> Rewards
                                </a>
                                <button onClick={() => { setView('booking'); window.scrollTo(0, 0); }}
                                    className="bg-brand-500 hover:bg-brand-600 text-white font-black px-3.5 md:px-5 h-10 rounded-full shadow-lg transition-colors text-xs md:text-sm whitespace-nowrap">
                                    Book<span className="hidden sm:inline"> Repair</span>
                                </button>
                                <button onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}
                                    className="md:hidden flex items-center justify-center w-10 h-10 rounded-full border border-gray-200 text-gray-700 flex-shrink-0">
                                    <i className="fas fa-bars"></i>
                                </button>
                            </div>
                        </div>
                    </nav>
                    <TrustBar />
                    {payNotice && (
                        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-center text-sm font-semibold text-amber-800 flex items-center justify-center gap-3 fade-in">
                            <i className="fas fa-circle-info"></i>
                            <span>{payNotice}</span>
                            <button onClick={() => setPayNotice('')} className="text-amber-500 hover:text-amber-700 transition-colors"><i className="fas fa-times"></i></button>
                        </div>
                    )}
                    {/* ── HOME ── */}
                    {view === 'home' && (
                        <main className="flex-1">
                            {/* HERO */}
                            <section className="bg-white pt-6 pb-10 md:py-24 px-4 text-center relative overflow-hidden">
                                <div className="absolute inset-0 hero-dots opacity-[0.03]"></div>
                                <div className="relative max-w-4xl mx-auto">
                                    <div className="inline-flex items-center gap-2 bg-brand-50 border border-brand-100 text-brand-700 text-xs md:text-sm font-bold px-3 md:px-4 py-1.5 md:py-2 rounded-full mb-4 md:mb-8">
                                        <span className="live-dot"></span>
                                        {SHOP_CLOSED ? 'Shop temporarily closed · we come to you' : `${shopOpenLabel()} · Peascod Street, Windsor`}
                                    </div>
                                    <h1 className="font-display text-[56px] sm:text-7xl md:text-8xl lg:text-[108px] font-black text-gray-900 leading-[0.95] md:leading-none mb-3 md:mb-5">
                                        <span className="block font-sans text-xs md:text-base font-bold text-brand-600 tracking-[0.2em] md:tracking-[0.25em] uppercase mb-2 md:mb-4">{SHOP_CLOSED ? 'Phone Repair in Windsor · We Come to You' : 'Phone Repair in Windsor'}</span>
                                        Drop it?<br/>
                                        <span className="text-brand-500">We fix it.</span>
                                    </h1>
                                    <p className="text-gray-500 text-[15px] md:text-xl font-medium mb-5 md:mb-10 max-w-2xl mx-auto leading-snug md:leading-relaxed">
                                        {SHOP_CLOSED ? (<>
                                            Our Peascod Street shop is <strong className="text-gray-800">temporarily closed</strong> due to a lease issue — so <strong className="text-gray-800">we come to you</strong>. Book online and we fix it at your home or work, or take it away and bring it back fixed. Same parts, <strong className="text-gray-800">same prices</strong>, same 12-month warranty.
                                        </>) : (<>
                                        Screens fixed in <strong className="text-gray-800">under 30 minutes</strong> on Peascod Street — plus <strong className="text-gray-800">quality used phones to buy</strong>, and <strong className="text-gray-800">cash or trade-in credit</strong> for your old device.
                                        </>)}
                                    </p>
                                    {/* FOUR PATHS — phone repair / console / buy / sell-trade. 2×2 on phones so the booking form stays near the top. */}
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 max-w-4xl mx-auto mb-6 md:mb-12 text-left">
                                        {[
                                            { icon: 'fa-screwdriver-wrench',   title: 'Repair My Phone',   sub: SHOP_CLOSED ? 'Screens from £39.99 · at your door' : 'Screens from £39.99 · ~30 min',            cta: 'Book below ↓',
                                              onClick: () => { track('hero_path_click', { path: 'repair' }); const el = document.getElementById('repair-funnel'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
                                            { icon: 'fa-gamepad',              title: 'Console Repair',    sub: 'HDMI £85 · clean £50 · liquid metal £85',   cta: GTA6_OUT ? 'Book a service →' : 'Get GTA 6 ready →', dark: true,
                                              onClick: () => { track('hero_path_click', { path: 'console' }); openConsole('', 'hero'); } },
                                            { icon: 'fa-mobile-screen-button', title: 'Buy a Used Phone',  sub: 'Unlocked · 3-year warranty',                cta: 'Shop phones →',
                                              onClick: () => { track('hero_path_click', { path: 'buy' }); window.location.href = '/phones-for-sale-windsor.html'; } },
                                            { icon: 'fa-arrows-rotate',        title: 'Sell or Trade In',  sub: SHOP_CLOSED ? 'Cash offer or money off' : 'Instant cash or money off',                 cta: 'Get a quote →',
                                              onClick: () => { track('hero_path_click', { path: 'sell' }); goSell('cash'); } }
                                        ].map(({ icon, title, sub, cta, onClick, dark }, i) => (
                                            <div key={i} onClick={onClick} role="button" className={`funnel-card card-shine rounded-2xl p-3.5 sm:p-5 ${dark ? 'border-gray-900 bg-gray-900' : 'border-gray-200 bg-white'}`}>
                                                <i className={`fas ${icon} text-xl sm:text-2xl mb-2 sm:mb-3 block ${dark ? 'text-brand-400' : 'text-brand-500'}`}></i>
                                                <div className={`font-display text-xl sm:text-2xl font-black leading-tight ${dark ? 'text-white' : 'text-gray-900'}`}>{title}</div>
                                                <div className="text-gray-400 text-xs sm:text-sm font-medium mt-1 leading-snug">{sub}</div>
                                                <div className={`font-bold text-xs sm:text-sm mt-2 sm:mt-3 ${dark ? 'text-brand-400' : 'text-brand-600'}`}>{cta}</div>
                                            </div>
                                        ))}
                                    </div>
                                    {renderFunnel()}
                                    <div className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-gray-400 flex-wrap">
                                        <span className="text-yellow-400 tracking-wider">★★★★★</span>
                                        <span>5.0 on Google</span>
                                        <span className="text-gray-300">·</span>
                                        <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-brand-600 transition-colors">500+ devices fixed for Windsor locals</a>
                                    </div>
                                </div>
                            </section>
                            {/* CONSOLE SERVICES — HDMI repair, maintenance, PS5 liquid metal */}
                            <section className="bg-gray-900 py-10 md:py-16 px-4" aria-labelledby="console-services-title">
                                <div className="max-w-5xl mx-auto">
                                    <div className="text-center mb-6 md:mb-10">
                                        <div className="inline-flex items-center gap-2 bg-brand-500 text-white text-[11px] md:text-xs font-black uppercase tracking-widest px-3 py-1.5 rounded-full mb-3">
                                            <i className="fas fa-gamepad"></i> {GTA6_OUT ? 'GTA 6 is out now' : 'GTA 6 launches 19 November'}
                                        </div>
                                        <h2 id="console-services-title" className="font-display text-4xl md:text-6xl font-black text-white leading-none mb-2">
                                            {GTA6_OUT ? 'Console struggling with GTA 6?' : 'Is your console ready?'}
                                        </h2>
                                        <p className="text-gray-400 font-medium max-w-xl mx-auto text-sm md:text-base">
                                            A dusty, hot or flaky PS5 or Xbox is the one that shuts down mid-mission. Fixed prices, no fix no fee, 12-month warranty on repairs.
                                        </p>
                                    </div>
                                    <div className="grid md:grid-cols-3 gap-3 md:gap-4">
                                        {[
                                            { key: 'hdmi',         icon: 'fa-tv',                     title: 'HDMI Port Repair',         price: 85, body: 'No signal or a black screen? Damaged HDMI ports on PS5 and Xbox replaced and tested.' },
                                            { key: 'maintenance',  icon: 'fa-fan',                    title: 'Maintenance Service',      price: 50, body: 'Full strip-down, dust cleared from fan and heatsink, fresh thermal paste, ports checked.' },
                                            { key: 'liquid-metal', icon: 'fa-temperature-arrow-down', title: 'PS5 Liquid Metal Service', price: 85, body: 'Overheating or jet-engine fan? We clean, re-apply and re-seal the liquid metal on the chip.' }
                                        ].map(({ key, icon, title, body, price }) => (
                                            <button type="button" key={key} onClick={() => openConsole(key, 'home_section')}
                                                className="funnel-card card-shine text-left bg-white/5 border-white/10 rounded-2xl p-4 md:p-6 flex md:block items-start gap-3.5">
                                                <i className={`fas ${icon} text-2xl md:text-3xl text-brand-400 md:mb-4 md:block w-8 md:w-auto text-center md:text-left flex-shrink-0 mt-0.5 md:mt-0`}></i>
                                                <span className="block flex-1">
                                                    <span className="flex items-baseline justify-between gap-3">
                                                        <span className="font-display text-2xl font-black text-white leading-tight">{title}</span>
                                                        <span className="font-display text-2xl font-black text-brand-400 whitespace-nowrap">£{price}</span>
                                                    </span>
                                                    <span className="block text-gray-400 text-sm font-medium mt-1 leading-snug">{body}</span>
                                                    <span className="block text-brand-400 font-bold text-sm mt-2 md:mt-4">Book now →</span>
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-center text-xs text-gray-500 font-medium mt-5">
                                        Also disc drives, power faults and controller drift · <a href="/console-repair-windsor.html" className="text-brand-400 font-bold underline underline-offset-2">all console repairs</a> · Not affiliated with Rockstar Games, Sony or Microsoft.
                                    </p>
                                </div>
                            </section>
                            <StatsBar />
                            <ServicesTicker />
                            <HowItWorks />
                            {/* BUY A PHONE */}
                            <section className="py-10 md:py-16 bg-white border-t border-gray-100 px-4">
                                <div className="max-w-6xl mx-auto">
                                    <div className="flex items-end justify-between mb-5 md:mb-8 flex-wrap gap-3 md:gap-4">
                                        <div>
                                            <div className="text-brand-500 font-bold text-xs uppercase tracking-widest mb-2">📱 In Stock Now</div>
                                            <h2 className="font-display text-4xl md:text-5xl font-black text-gray-900">Phones For Sale</h2>
                                            <p className="text-gray-400 font-medium mt-1">Refurbished, unlocked & warrantied — trade in your old phone and pay less</p>
                                        </div>
                                        <a href="/phones-for-sale-windsor.html" className="bg-gray-900 hover:bg-black text-white font-display font-black text-lg px-6 py-3 rounded-2xl transition-colors whitespace-nowrap shadow-lg">
                                            Shop All Phones →
                                        </a>
                                    </div>
                                    {phonesLoading ? (
                                        <div className="flex justify-center py-12"><div className="w-10 h-10 border-4 border-brand-100 border-t-brand-500 rounded-full animate-spin"></div></div>
                                    ) : phones.length === 0 ? (
                                        <div className="bg-gray-900 rounded-3xl p-8 md:p-10 text-center relative overflow-hidden">
                                            <div className="absolute top-0 right-0 w-80 h-80 opacity-[0.07]" style={{ background: "radial-gradient(circle, #10b981 0%, transparent 70%)", transform: "translate(30%, -30%)" }}></div>
                                            <div className="relative">
                                                <h3 className="font-display text-3xl font-black text-white mb-2">Fresh stock arriving</h3>
                                                <p className="text-gray-400 font-medium mb-5 max-w-md mx-auto">We're refreshing our range. Tap below or call to see today's handsets.</p>
                                                <a href="/phones-for-sale-windsor.html" className="inline-block bg-brand-500 hover:bg-brand-600 text-white font-black px-6 py-3 rounded-xl transition-colors">View Shop →</a>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="phone-rail flex md:grid md:grid-cols-3 gap-3 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 pb-3 md:pb-0">
                                            {featuredPhones(phones).map(ph => (
                                                <button type="button" key={ph.id}
                                                    aria-label={`View ${ph.name}${ph.storage ? ` ${ph.storage}` : ''} for ${gbp(phonePricingFor(ph).current)}`}
                                                    className="funnel-card group text-left border-gray-200 bg-white rounded-3xl overflow-hidden flex flex-col snap-start flex-shrink-0 w-[76%] sm:w-[46%] md:w-full"
                                                    onClick={() => openBuy(ph)}>
                                                    <div className="h-44 md:h-64 bg-gradient-to-b from-gray-50 to-white flex items-center justify-center overflow-hidden relative border-b border-gray-100">
                                                        <PhoneImage phone={ph} />
                                                        {phonePricingFor(ph).onSale && (
                                                            <span className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-black uppercase tracking-wide px-3 py-1.5 rounded-full shadow-lg">
                                                                Sale · {phonePricingFor(ph).percent}% off
                                                            </span>
                                                        )}
                                                        <span className="absolute top-3 right-3 bg-white/90 border border-gray-200 text-gray-700 text-[10px] font-black uppercase tracking-wide px-2.5 py-1.5 rounded-full shadow-sm">
                                                            {Number(ph.stock) === 1 ? 'Last one' : 'In stock'}
                                                        </span>
                                                    </div>
                                                    <div className="p-5 flex flex-col flex-1">
                                                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                                                            {ph.condition && <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${conditionBadge(ph.condition)}`}>{ph.condition}</span>}
                                                            {ph.storage && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{ph.storage}</span>}
                                                            {ph.color && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">{ph.color}</span>}
                                                        </div>
                                                        <h3 className="font-display text-2xl font-black text-gray-900 leading-tight">{ph.name}</h3>
                                                        <PhoneSoftware phone={ph} />
                                                        <PhoneConditionDetails phone={ph} />
                                                        <div className="flex gap-3 mt-3 text-[11px] font-bold text-gray-500">
                                                            <span><i className="fas fa-circle-check text-brand-500 mr-1"></i>3-year warranty</span>
                                                            <span><i className="fas fa-lock-open text-brand-500 mr-1"></i>Unlocked</span>
                                                        </div>
                                                        <div className="mt-auto flex items-center justify-between pt-3">
                                                            <PhoneSalePrice phone={ph} />
                                                            <span className="bg-brand-500 group-hover:bg-brand-600 text-white font-black px-5 py-2.5 rounded-xl text-sm shadow">View →</span>
                                                        </div>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {phones.length > 1 && <p className="md:hidden text-center text-xs font-bold text-gray-400 mt-1">Swipe for more · <a href="/phones-for-sale-windsor.html" className="text-brand-600 underline underline-offset-2">see all {phones.length} in stock</a></p>}
                                    {/* LOYALTY */}
                                    <a href={REWARDS_URL} onClick={() => track('rewards_click', { source: 'home_banner' })}
                                        className="mt-8 md:mt-12 flex flex-wrap items-center gap-3 md:gap-5 bg-brand-50 border-2 border-brand-100 hover:border-brand-500 transition-colors rounded-3xl p-4 md:p-6">
                                        <span className="w-12 h-12 bg-brand-500 rounded-2xl text-white flex items-center justify-center text-xl flex-shrink-0"><i className="fas fa-gift"></i></span>
                                        <span className="flex-1 min-w-[180px]">
                                            <span className="block font-display text-2xl md:text-3xl font-black text-gray-900 leading-tight">Windsor Express Rewards</span>
                                            <span className="block text-sm text-gray-500 font-medium">A loyalty card on your phone. 1 point for every £1 you spend, £7 off every 100 points.</span>
                                        </span>
                                        <span className="bg-brand-500 text-white font-black px-5 py-3 rounded-xl text-sm whitespace-nowrap w-full sm:w-auto text-center">Get my loyalty card →</span>
                                    </a>
                                </div>
                            </section>
                            {/* SELL / TRADE-IN BANNER */}
                            <section className="py-10 md:py-16 bg-gray-50 px-4">
                                <div className="max-w-5xl mx-auto">
                                    <div className="bg-gray-900 rounded-3xl p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden shadow-xl">
                                        <div className="absolute top-0 right-0 w-96 h-96 opacity-[0.06]"
                                            style={{ background: "radial-gradient(circle, #10b981 0%, transparent 70%)", transform: "translate(30%, -30%)" }}></div>
                                        <div className="relative text-center md:text-left">
                                            <div className="text-brand-400 font-bold text-xs uppercase tracking-widest mb-2">💸 Top Prices Paid · Trade-Ins Welcome</div>
                                            <h2 className="font-display text-4xl md:text-5xl font-black text-white mb-3">Sell or Trade In Your Old Phone</h2>
                                            <p className="text-gray-400 font-medium max-w-md leading-relaxed">Upgrading? Need quick cash? We pay top market rates for old or broken devices — or put the value straight toward any phone we sell.</p>
                                        </div>
                                        <div className="relative flex flex-col sm:flex-row md:flex-col gap-3 flex-shrink-0">
                                            <button onClick={() => goSell('cash')}
                                                className="bg-white text-gray-900 font-display font-black text-xl px-8 py-4 rounded-2xl hover:bg-gray-100 transition-colors whitespace-nowrap shadow-lg">
                                                Get Cash Quote →
                                            </button>
                                            <button onClick={() => goSell('trade')}
                                                className="bg-brand-500 hover:bg-brand-600 text-white font-display font-black text-xl px-8 py-4 rounded-2xl transition-colors whitespace-nowrap shadow-lg">
                                                Trade In & Upgrade →
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </section>
                            {/* AGE-RESTRICTED IN-STORE PRODUCTS */}
                            {!SHOP_CLOSED && (
<section className="py-10 md:py-16 bg-white border-t border-gray-100 px-4">
                                <div className="max-w-5xl mx-auto">
                                    <div className="text-center mb-10">
                                        <div className="inline-flex items-center gap-2 bg-gray-900 text-white text-xs font-black uppercase tracking-widest px-4 py-2 rounded-full mb-4">
                                            <i className="fas fa-id-card"></i> 18+ only
                                        </div>
                                        <h2 className="font-display text-4xl md:text-5xl font-black text-gray-900 mb-2">Age-Restricted Products</h2>
                                        <p className="text-gray-500 font-medium">Available to adults in store only, with age verification</p>
                                    </div>
                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div className="bg-gray-50 p-8 rounded-3xl border border-gray-100 flex flex-col justify-center">
                                            <div className="w-14 h-14 bg-brand-50 text-brand-500 rounded-xl flex items-center justify-center text-2xl mb-5">
                                                <i className="fas fa-store"></i>
                                            </div>
                                            <h3 className="font-display text-3xl font-black text-gray-900 mb-3">In-Store Information</h3>
                                            <p className="text-gray-500 font-medium leading-relaxed">Adult customers can ask staff for factual product information in store. We do not take online orders for age-restricted products.</p>
                                        </div>
                                        <div className="bg-amber-50 p-8 rounded-3xl border border-amber-100 flex flex-col justify-center">
                                            <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center text-2xl mb-5">
                                                <i className="fas fa-shield-halved"></i>
                                            </div>
                                            <h3 className="font-display text-3xl font-black text-amber-900 mb-3">Challenge 25</h3>
                                            <p className="text-amber-800/80 font-medium leading-relaxed">Vape products are not sold to anyone under 18. If you look under 25, please be ready to show accepted photo identification.</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                            )}
                            {/* REVIEWS */}
                            <section className="py-10 md:py-16 bg-gray-50 border-t border-gray-100 px-4">
                                <div className="max-w-7xl mx-auto">
                                    <div className="text-center mb-10">
                                        <h2 className="font-display text-4xl md:text-5xl font-black text-gray-900 mb-2">Trusted by Windsor</h2>
                                        <div className="text-yellow-400 text-xl mb-1 tracking-wide">★★★★★</div>
                                        <p className="text-gray-400 font-medium text-sm">5.0 · Based on real Google reviews</p>
                                        <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer"
                                            className="inline-flex items-center gap-2 mt-4 bg-white border border-gray-200 hover:border-brand-500 text-gray-700 text-sm font-bold px-5 py-2.5 rounded-full transition-colors shadow-sm">
                                            <i className="fab fa-google text-brand-500"></i> Read all our reviews on Google →
                                        </a>
                                    </div>
                                    <div className="grid md:grid-cols-3 gap-5 max-w-6xl mx-auto">
                                        {[
                                            { name: "Jaipreet Bains", initial: "J", col: "bg-blue-100 text-blue-700",  time: "5 weeks ago",
                                              text: '"Done within 20 minutes, very professional messaging and scheduling like booking a slot and overall very good customer service and great experience!!! 10/10!"' },
                                            { name: "Shefak Alis",    initial: "S", col: "bg-red-100 text-red-700",    time: "4 weeks ago",
                                              text: '"The staff were really friendly and knowledgeable, and they helped replace the battery in my iPhone quickly and professionally. I\'d definitely recommend this shop!"' },
                                            { name: "Agnes Farrer",   initial: "A", col: "bg-green-100 text-green-700",time: "Yesterday",
                                              text: '"The best vape and food and drink and technology shop in the whole of Windsor — very welcoming owner and lovely vibes. Tanish is the best!"' }
                                        ].map(({ name, initial, col, time, text }, i) => (
                                            <div key={i} className="review-card bg-white p-7 rounded-2xl border border-gray-100 shadow-sm">
                                                <div className="flex justify-between items-start mb-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 ${col} rounded-full flex items-center justify-center font-black text-lg`}>{initial}</div>
                                                        <div>
                                                            <div className="font-bold text-gray-900 text-sm">{name}</div>
                                                            <div className="text-xs text-gray-400">{time}</div>
                                                        </div>
                                                    </div>
                                                    <i className="fab fa-google text-gray-300 text-lg"></i>
                                                </div>
                                                <div className="text-yellow-400 text-sm mb-3">★★★★★</div>
                                                <p className="text-gray-600 text-sm leading-relaxed font-medium">{text}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </section>
                            <FAQSection />
                            {/* LOCAL SEO CONTENT */}
                            <section className="py-10 md:py-16 bg-gray-50 border-t border-gray-100 px-4">
                                <div className="max-w-4xl mx-auto">
                                    <h2 className="font-display text-4xl md:text-5xl font-black text-gray-900 mb-8 text-center">Windsor's Device Repair & Used Phone Experts</h2>
                                    <div className="grid md:grid-cols-2 gap-x-10 gap-y-8 text-gray-500 text-sm font-medium leading-relaxed">
                                        <div>
                                            <h3 className="font-display text-2xl font-bold text-gray-800 mb-2">iPhone & Samsung repair in Windsor</h3>
                                            <p>{SHOP_CLOSED ? "Cracked screen, dying battery or a phone that won't charge? Our Peascod Street shop is temporarily closed while a lease issue is sorted out, so we now come to you. We repair every iPhone and Samsung Galaxy model at your home or work across Windsor, Slough, Maidenhead, Ascot, Staines, Egham and nearby, with most screens done at your door in about 30 minutes. If a repair needs longer, we take it with us and bring it back fixed. iPhone screen repairs start at £39.99 (the same prices as our shop), every part we fit is covered by a 12-month warranty, and if we can't fix it you don't pay a penny. Further afield? Our tracked mail-in service covers the rest of the UK." : <>Cracked screen, dying battery or a phone that won't charge? Our technicians repair every iPhone and Samsung Galaxy model in store on Peascod Street, with most screen repairs done in under 30 minutes while you wait. iPhone screen repairs start at £39.99, every part we fit is covered by a 12-month warranty, and if we can't fix it you don't pay a penny. Walk in seven days a week or book a slot online — and if you're not local, our tracked mail-in service covers the whole of the UK.</>}</p>
                                        </div>
                                        <div>
                                            <h3 className="font-display text-2xl font-bold text-gray-800 mb-2">iPad, tablet & games console repair</h3>
                                            <p>We don't just fix phones. Bring us your iPad or Android tablet for screen and battery replacement, or your PlayStation, Xbox or Nintendo Switch for <a href="/ps5-hdmi-repair-windsor.html" className="text-brand-600 font-bold underline underline-offset-2">HDMI port repairs</a>, a deep-clean maintenance service, <a href="/ps5-liquid-metal-service-windsor.html" className="text-brand-600 font-bold underline underline-offset-2">PS5 liquid metal servicing</a>, drive faults and controller drift. Laptops and other devices are welcome too — {SHOP_CLOSED ? 'book a visit' : 'drop in'} for a free, no-obligation diagnostic and an honest quote before any work starts.</p>
                                        </div>
                                        <div>
                                            <h3 className="font-display text-2xl font-bold text-gray-800 mb-2">Buy refurbished phones with warranty</h3>
                                            <p>Looking for a second-hand phone in Windsor you can actually trust? Every refurbished handset we sell is fully tested, unlocked to all networks and backed by a 3-year Windsor Express warranty. {SHOP_CLOSED ? 'While our shop is temporarily closed, every phone is sent to your door by tracked delivery.' : 'Collect in store the same day or have it posted to your door, tracked.'} Trade in your old phone at checkout and pay only the difference.</p>
                                        </div>
                                        <div>
                                            <h3 className="font-display text-2xl font-bold text-gray-800 mb-2">Sell your phone for cash in Windsor</h3>
                                            <p>Upgrading, decluttering or just need cash today? We buy phones, tablets and other devices in any condition — flawless, worn or broken. {SHOP_CLOSED ? "Get a quote online in under a minute and, if you're happy with the offer, we'll come to you to check it and complete the sale." : 'Get a quote online in under a minute, bring your device in, and walk out with cash in hand.'} Serving Windsor, Eton, Datchet, Old Windsor, Slough, Maidenhead, Ascot, Staines, Egham and Virginia Water.</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                            {/* MAP + SHOPFRONT */}
                            {!SHOP_CLOSED && (
<section className="py-10 md:py-16 bg-gray-50 border-t border-gray-100 px-4">
                                <div className="max-w-6xl mx-auto">
                                    <div className="text-center mb-8">
                                        <h2 className="font-display text-4xl md:text-5xl font-black text-gray-900 mb-2">Find Us</h2>
                                        <p className="text-gray-400 font-medium">Queen Annes Court, 3 Peascod St, Windsor SL4 1DG — look for the green glow</p>
                                    </div>
                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div className="h-[380px] rounded-3xl overflow-hidden shadow-xl border border-gray-200 bg-gray-900 relative">
                                            <img src="/og-image.jpg" alt="Windsor Express phone repairs, used phones and trade-ins on Peascod Street"
                                                className="w-full h-full object-cover" loading="lazy" width="1200" height="630" />
                                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-gray-950 via-gray-950/90 to-transparent p-6 pt-16 text-white">
                                                <div className="font-display text-3xl font-black">Visit Windsor Express</div>
                                                <p className="text-gray-200 text-sm font-medium mt-1 mb-3">Queen Annes Court, 3 Peascod Street, Windsor SL4 1DG</p>
                                                <a href={GOOGLE_MAPS_URL} target="_blank" rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 px-4 py-2 rounded-full text-sm font-bold transition-colors">
                                                    <i className="fas fa-diamond-turn-right"></i> Get directions
                                                </a>
                                            </div>
                                        </div>
                                        <div className="h-[380px] rounded-3xl overflow-hidden shadow-xl border border-gray-200">
                                            <iframe src="https://maps.google.com/maps?q=Windsor%20Express,%20Queen%20Annes%20Court,%203%20Peascod%20St,%20Windsor%20SL4%201DG&t=&z=19&ie=UTF8&iwloc=&output=embed"
                                                title="Map showing Windsor Express on Peascod Street"
                                                className="w-full h-full border-0" allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                                        </div>
                                    </div>
                                </div>
                            </section>
                            )}
                        </main>
                    )}
                    {view === 'booking' && (
                        <main className="py-5 md:py-12 bg-gray-50 flex-1 px-3 md:px-4">
                            <div className="max-w-7xl mx-auto">{renderFunnel()}</div>
                        </main>
                    )}
                    {view === 'sell' && (
                        <main className="py-5 md:py-12 bg-gray-50 flex-1 px-3 md:px-4">
                            <div className="max-w-7xl mx-auto">{renderSellPage()}</div>
                        </main>
                    )}
                    {view === 'shop' && (
                        <main className="py-5 md:py-12 bg-gray-50 flex-1 px-3 md:px-4">
                            <div className="max-w-7xl mx-auto">
                                {soldNotice && (
                                    <div role="status" className="mb-4 md:mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-start gap-3">
                                        <i className="fas fa-circle-info mt-0.5"></i>
                                        <p className="flex-1"><span className="font-bold">Sorry, that phone has just sold.</span> Here's everything still in stock, or call/WhatsApp 07912 150397 and we'll find you a similar one.</p>
                                        <button type="button" onClick={() => setSoldNotice(false)} aria-label="Dismiss" className="text-amber-700 hover:text-amber-900"><i className="fas fa-xmark"></i></button>
                                    </div>
                                )}
                                {renderShop()}
                            </div>
                        </main>
                    )}
                    {view === 'checkout' && (
                        <main className="py-5 md:py-12 bg-gray-50 flex-1 px-3 md:px-4">
                            <div className="max-w-7xl mx-auto">{renderCheckout()}</div>
                        </main>
                    )}
                    {view === 'confirmed' && (
                        <main className="py-5 md:py-12 bg-gray-50 flex-1 px-3 md:px-4">
                            <div className="max-w-7xl mx-auto">{renderConfirmation()}</div>
                        </main>
                    )}
                    {/* FOOTER */}
                    <footer className="bg-gray-900 text-white pt-16 pb-8">
                        <div className="max-w-7xl mx-auto px-4 grid md:grid-cols-3 gap-10 mb-12">
                            <div>
                                <div className="flex items-center mb-4">
                                    <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center mr-2 text-white text-xs"><i className="fas fa-bolt"></i></div>
                                    <span className="font-display text-xl font-black">WINDSOR <span className="text-brand-400">EXPRESS</span></span>
                                </div>
                                <p className="text-gray-400 text-sm font-medium leading-relaxed">Windsor's most trusted shop for phone repairs, quality used phones, and trade-ins. Fast, fair, and fully guaranteed.</p>
                            </div>
                            <div>
                                <h3 className="font-bold text-xs uppercase tracking-widest text-gray-500 mb-4">Contact</h3>
                                <p className="text-gray-400 text-sm mb-2 font-medium">{SHOP_CLOSED ? '3 Peascod St, Windsor SL4 1DG (shop temporarily closed)' : '3 Peascod St, Windsor SL4 1DG'}</p>
                                <a href={`tel:${SHOP_PHONE}`} className="text-white font-bold hover:text-brand-400 transition-colors flex items-center gap-2 text-sm">
                                    <i className="fas fa-phone text-brand-500 text-xs"></i> 07912 150397
                                </a>
                                <a href={REWARDS_URL} onClick={() => track('rewards_click', { source: 'footer' })} className="text-white font-bold hover:text-brand-400 transition-colors flex items-center gap-2 text-sm mt-3">
                                    <i className="fas fa-gift text-brand-500 text-xs"></i> Rewards — get your loyalty card
                                </a>
                            </div>
                            <div>
                                <h3 className="font-bold text-xs uppercase tracking-widest text-gray-500 mb-4">{SHOP_CLOSED ? 'Shop Status' : 'Opening Hours'}</h3>
                                {SHOP_CLOSED ? (
                                <div className="space-y-2 text-sm text-gray-400 font-medium">
                                    <p>Our Peascod Street shop is temporarily closed due to a lease issue.</p>
                                    <p>We come to you: repairs at your home or work, same prices.</p>
                                    <p><a href="/phone-repair-at-home.html" className="text-white font-bold hover:text-brand-400 transition-colors">Book a home visit →</a></p>
                                </div>
                                ) : (
                                <div className="space-y-2 text-sm text-gray-400 font-medium">
                                    <p>Mon – Sat: 10:00 AM – 8:00 PM</p>
                                    <p>Sunday: 10:30 AM – 7:00 PM</p>
                                </div>
                                )}
                            </div>
                        </div>
                        <div className="max-w-7xl mx-auto px-4 border-t border-gray-800 pt-8 text-center text-gray-600 text-xs font-medium leading-relaxed">
                            <p className="mb-2">
                                <strong className="text-gray-500">Services:</strong> <a href="/phone-repair-at-home.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Phone Repair at Home (We Come to You)</a> · <a href="/iphone-repair-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">iPhone Repair Windsor</a> · <a href="/samsung-repair-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Samsung Repair</a> · <a href="/ipad-repair-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">iPad &amp; Tablet Repair</a> · <a href="/console-repair-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Games Console Repair</a> · <a href="/ps5-hdmi-repair-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">PS5 HDMI Repair</a> · <a href="/ps5-liquid-metal-service-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">PS5 Liquid Metal Service</a> · Water Damage · Charging Port Fix · <a href="/phones-for-sale-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Buy Refurbished Phones</a> · <a href="/sell-my-phone-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Sell My Phone for Cash</a> · Device Trade-In
                            </p>
                            <p className="mb-2">
                                <strong className="text-gray-500">Shop:</strong> <a href="/phones/" className="hover:text-brand-400 underline underline-offset-2 transition-colors">All phones in stock</a> · <a href="/phones-for-sale-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Phones for sale in Windsor</a> · <a href="/sell-my-phone-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Sell your phone</a> · <a href="/where-to-repair-your-phone-in-windsor.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Where to repair your phone in Windsor</a>
                            </p>
                            <p className="mb-4">
                                <strong className="text-gray-500">Areas Served:</strong> Windsor SL4 · <a href="/phone-repair-eton.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Eton</a> · <a href="/phone-repair-slough.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Slough</a> · <a href="/phone-repair-maidenhead.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Maidenhead</a> · <a href="/phone-repair-ascot.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Ascot</a> · <a href="/phone-repair-staines.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Staines</a> · <a href="/phone-repair-egham.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Egham</a> · <a href="/phone-repair-datchet.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Datchet &amp; Old Windsor</a> · <a href="/areas-we-cover.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors font-bold">All areas →</a>
                            </p>
                            <p className="mb-4">
                                <a href="/privacy.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Privacy &amp; cookies</a> ·
                                {' '}<a href="/terms.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Terms</a> ·
                                {' '}<a href="/returns.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Returns &amp; cancellation</a> ·
                                {' '}<a href="/warranty.html" className="hover:text-brand-400 underline underline-offset-2 transition-colors">Warranty</a> ·
                                {' '}<button type="button" data-cookie-settings className="hover:text-brand-400 underline underline-offset-2 transition-colors">Cookie settings</button>
                            </p>
                            <p>&copy; 2026 Windsor Express. All rights reserved. Age-restricted products are sold in store only to customers aged 18+.</p>
                        </div>
                    </footer>
                </div>
            );
        };
        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
    
