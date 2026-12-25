import { after } from 'next/server';

/* Copie de chaque lead vers le dashboard (projet medialead-crm). Variables Vercel :
   - CRM_URL     adresse du dashboard, ex. https://crm.medialead.ma
   - CRM_SECRET  clé secrète, identique dans les 3 projets (site, landings, dashboard)
   Sans ces deux variables, rien n'est envoyé. Le dashboard ignore les doublons.
   Aucun lead perdu en silence : deux essais tout de suite, deux autres après la réponse au visiteur, puis `onLost`
   (email d'alerte à l'équipe avec toute la fiche). Tient dans les 60 s de maxDuration des routes. */
export const crmEnabled = () => !!process.env.CRM_URL && !!process.env.CRM_SECRET;

type Outcome = 'ok' | 'refused' | 'down';
async function attempt(lead: Record<string, unknown>, path = '/api/ingest'): Promise<Outcome> {
  try {
    const res = await fetch(new URL(path, process.env.CRM_URL), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CRM_SECRET}` },
      body: JSON.stringify(lead), signal: AbortSignal.timeout(6000),
    });
    if (res.ok) return 'ok';
    console.error('[crm] envoi refusé :', path, res.status);
    return res.status < 500 ? 'refused' : 'down';
  } catch (e) { console.error('[crm] envoi impossible :', e instanceof Error ? e.message : e); return 'down'; }
}

export async function sendToCrm(lead: Record<string, unknown>, onLost: () => Promise<unknown>): Promise<boolean> {
  if (!crmEnabled()) return false;
  let r = await attempt(lead);
  if (r === 'down') r = await attempt(lead);
  if (r === 'ok') return true;
  after(async () => {
    for (const wait of [4_000, 12_000]) {
      if (r !== 'down') break;
      await new Promise(done => setTimeout(done, wait));
      r = await attempt(lead);
    }
    if (r === 'ok') { console.info('[crm] lead enregistré après un nouvel essai'); return; }
    console.error('[crm] lead absent du dashboard, alerte par email :', (await onLost()) ? 'envoyée' : 'non envoyée');
  });
  return false;
}

/* Clic vers WhatsApp : envoyé après la réponse, avec un nouvel essai si le dashboard ne répond pas. */
export function sendClickToCrm(click: Record<string, unknown>) {
  if (crmEnabled()) after(async () => { if (await attempt(click, '/api/ingest/whatsapp') === 'down') await attempt(click, '/api/ingest/whatsapp'); });
}
