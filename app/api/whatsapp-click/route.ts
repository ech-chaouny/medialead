import { sendClickToCrm } from '@/lib/crm';

/* Clic sur un bouton WhatsApp (lib/whatsapp-click.ts), transmis au dashboard. Répond toujours 204 : rien à afficher. */
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim().slice(0, max) : '');
const hits = new Map<string, number[]>();
const limited = (ip: string) => {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter(t => now - t < 10 * 60_000);
  recent.push(now); hits.set(ip, recent);
  return recent.length > 20;
};

export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  const site = request.headers.get('sec-fetch-site');
  if ((site && site !== 'same-origin') || limited(request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown')) return done;
  let body: Record<string, unknown>;
  try { const text = await request.text(); if (text.length > 10_000) return done; body = JSON.parse(text); } catch { return done; }
  const visit = clean(body?.visit, 60), page = clean(body?.page, 200);
  if (!visit || !page.startsWith('/')) return done;
  const a = (body.attribution && typeof body.attribution === 'object' ? body.attribution : {}) as Record<string, unknown>;
  sendClickToCrm({
    origin: 'site', visit, page, position: clean(body.position, 40), at: new Date().toISOString(),
    ...Object.fromEntries(UTM.map(k => [k, clean(a[k], 500)])), landing_page: clean(a.landing_page, 1000), referrer: clean(a.referrer, 1000),
  });
  return done;
}
