import { readAttribution } from './attribution';

/* Compte les clics vers WhatsApp dans le dashboard : page, bouton et provenance, sans nom ni numéro.
   `visit` : identifiant au hasard, gardé le temps de la visite, pour ne pas compter deux fois la même personne. */
export function sendWhatsappClick(position: string) {
  try {
    let visit = '';
    try { visit = sessionStorage.getItem('ml_visit') ?? ''; } catch { /* stockage indisponible */ }
    if (!visit) { visit = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; try { sessionStorage.setItem('ml_visit', visit); } catch { /* idem */ } }
    const body = JSON.stringify({ visit, position, page: window.location.pathname, attribution: readAttribution() });
    // sendBeacon part même si le téléphone quitte la page pour ouvrir WhatsApp.
    if (!navigator.sendBeacon?.('/api/whatsapp-click', new Blob([body], { type: 'application/json' }))) void fetch('/api/whatsapp-click', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  } catch { /* la mesure ne doit jamais bloquer le lien */ }
}
