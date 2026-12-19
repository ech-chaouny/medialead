import type { Consent } from './consent';

/* Mesure : Google Tag Manager, GA4, Meta Pixel et Google Ads (voir lib/consent.ts).
   Tout se charge dès l'arrivée sur le site, consentement accordé par défaut (DEFAULT_CONSENT, sans bannière).
   Si le visiteur refuse via « Gérer mes cookies », Google passe en mode refusé (aucun cookie, signaux sans identifiant)
   et le Meta Pixel n'est plus chargé.
   Identifiants dans les variables d'environnement Vercel (GTM et Pixel ont une valeur par défaut, ce sont des identifiants publics).
   Les événements partent toujours dans window.dataLayer (sans donnée personnelle), vers GA4 et Google Ads
   (sans cookie tant que le consentement est refusé), et vers Meta seulement si le Pixel est chargé. */

const GA4 = process.env.NEXT_PUBLIC_GA4_ID;
const GTM = process.env.NEXT_PUBLIC_GTM_ID || 'GTM-TG6RXNCB';
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1856678035547939';
const ADS = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID; // AW-XXXXXXXXX
const ADS_LEAD_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_LEAD_LABEL; // libellé de la conversion « lead »
const ADS_WA_LABEL = process.env.NEXT_PUBLIC_GOOGLE_ADS_WHATSAPP_LABEL; // libellé de la conversion secondaire « WhatsApp – clic »

type Fn = (...args: unknown[]) => void;
declare global {
  interface Window { dataLayer?: unknown[]; gtag?: Fn; fbq?: Fn & { callMethod?: Fn; queue?: unknown[]; loaded?: boolean; version?: string; push?: Fn }; _fbq?: unknown }
}

const loaded = { ga4: false, ads: false, pixel: false, booted: false };
let adsGranted = false;

const addScript = (src: string) => {
  const s = document.createElement('script');
  s.async = true; s.src = src;
  document.head.appendChild(s);
};

const state = (ok: boolean) => ok ? 'granted' : 'denied';
const consentState = (c: Consent | null) => ({
  analytics_storage: state(!!c?.analytics), ad_storage: state(!!c?.ads), ad_user_data: state(!!c?.ads), ad_personalization: state(!!c?.ads),
});

/* Chargement des balises Google, une seule fois : consentement refusé par défaut, puis le choix déjà mémorisé s'il existe. */
function bootGoogle(c: Consent | null) {
  if (loaded.booted) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
  window.gtag('consent', 'default', { ...consentState(null), wait_for_update: 500 });
  window.gtag('set', 'url_passthrough', true); // garde le GCLID dans les liens internes quand les cookies sont refusés
  window.gtag('set', 'ads_data_redaction', true); // masque les identifiants publicitaires tant que la publicité est refusée
  if (c) window.gtag('consent', 'update', consentState(c));
  if (GTM) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${GTM}`);
  }
  const first = GA4 || ADS;
  if (first) {
    window.gtag('js', new Date());
    addScript(`https://www.googletagmanager.com/gtag/js?id=${first}`);
    if (GA4) { window.gtag('config', GA4); loaded.ga4 = true; }
    if (ADS) { window.gtag('config', ADS, { allow_enhanced_conversions: true }); loaded.ads = true; }
  }
  loaded.booted = true;
}

function ensurePixel(id: string) {
  if (loaded.pixel) return;
  const f = function (...args: unknown[]) { f.callMethod ? f.callMethod(...args) : f.queue!.push(args); } as NonNullable<Window['fbq']>;
  f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
  window.fbq = f; window._fbq = f;
  addScript('https://connect.facebook.net/en_US/fbevents.js');
  window.fbq('init', id);
  window.fbq('track', 'PageView');
  loaded.pixel = true;
}

/* Au chargement (choix mémorisé ou choix par défaut) et à chaque nouveau choix : mode de consentement Google mis à jour ;
   Meta Pixel chargé si la publicité est acceptée, coupé aussitôt si elle est refusée en cours de visite. */
export function applyConsent(c: Consent) {
  if (loaded.booted) window.gtag!('consent', 'update', consentState(c));
  else bootGoogle(c);
  adsGranted = c.ads;
  if (loaded.pixel) window.fbq!('consent', c.ads ? 'grant' : 'revoke');
  else if (c.ads && PIXEL) ensurePixel(PIXEL);
}

/* Page vue lors d'une navigation interne (GA4 suit déjà l'historique ; Meta non). */
export function trackPageView() {
  if (loaded.pixel) window.fbq!('track', 'PageView');
}

/* Correspondance avec Meta : événements standard, puis événements personnalisés.
   Côté Google, tous les événements partent dans window.dataLayer (déclencheurs « Événement personnalisé » dans GTM)
   et vers GA4 si NEXT_PUBLIC_GA4_ID est défini. */
const pixelEvents: Record<string, string> = { form_submit: 'Lead', whatsapp_click: 'Contact', phone_click: 'Contact', email_click: 'Contact', view_content: 'ViewContent' };
const pixelCustom: Record<string, string> = { audit_complete: 'AuditComplete', growth_audit_start: 'AuditStart', form_start: 'FormStart', video_play: 'VideoPlay' };

/* Événement de suivi. Pas de nom, email ni téléphone dans les paramètres. */
export function track(event: string, params: Record<string, unknown> = {}) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, page: window.location.pathname, ...params });
  if (loaded.ga4) window.gtag!('event', event, params);
  if (loaded.pixel) {
    if (pixelEvents[event]) window.fbq!('track', pixelEvents[event], params);
    else if (pixelCustom[event]) window.fbq!('trackCustom', pixelCustom[event], params);
  }
  if (loaded.ads && event === 'form_submit' && ADS_LEAD_LABEL) {
    const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now());
    window.gtag!('event', 'conversion', { send_to: `${ADS}/${ADS_LEAD_LABEL}`, value: 1, currency: 'MAD', transaction_id: id });
  }
  if (loaded.ads && event === 'whatsapp_click' && ADS_WA_LABEL) window.gtag!('event', 'conversion', { send_to: `${ADS}/${ADS_WA_LABEL}` });
}

/* Conversions améliorées Google Ads : email et téléphone du prospect, transmis à la balise Google
   (hachés par gtag avant envoi) juste avant la conversion Lead. Seulement si la publicité est acceptée ;
   jamais dans dataLayer ni vers Meta. Téléphone au format international (+212…). */
export function setUserData({ email, phone }: { email?: string; phone?: string }) {
  if (!loaded.ads || !adsGranted || !window.gtag) return;
  const mail = (email ?? '').trim().toLowerCase();
  let tel = (phone ?? '').replace(/[^\d+]/g, '');
  if (tel.startsWith('00')) tel = `+${tel.slice(2)}`;
  else if (/^0[5-7]\d{8}$/.test(tel)) tel = `+212${tel.slice(1)}`;
  else if (/^[5-7]\d{8}$/.test(tel)) tel = `+212${tel}`;
  const data: Record<string, string> = {};
  if (mail) data.email = mail;
  if (/^\+\d{8,15}$/.test(tel)) data.phone_number = tel;
  if (Object.keys(data).length) window.gtag('set', 'user_data', data);
}
