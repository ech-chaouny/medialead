/* Copie de chaque lead vers le dashboard (projet medialead-crm). Variables Vercel :
   - CRM_URL     adresse du dashboard, ex. https://crm.medialead.ma
   - CRM_SECRET  clé secrète, identique dans les 3 projets (site, landings, dashboard)
   Sans ces deux variables, rien n'est envoyé. Deux essais ; le dashboard ignore les doublons. */
export const crmEnabled = () => !!process.env.CRM_URL && !!process.env.CRM_SECRET;

export async function sendToCrm(lead: Record<string, unknown>): Promise<boolean> {
  if (!crmEnabled()) return false;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(new URL('/api/ingest', process.env.CRM_URL), {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.CRM_SECRET}` },
        body: JSON.stringify(lead), signal: AbortSignal.timeout(6000),
      });
      if (res.ok) return true;
      console.error('[crm] lead refusé :', res.status);
      if (res.status < 500) return false;
    } catch (e) { console.error('[crm] envoi impossible :', e instanceof Error ? e.message : e); }
  }
  return false;
}
