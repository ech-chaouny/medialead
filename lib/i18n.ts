/* Langues du site : chaque page a une adresse fixe par langue, /fr/contact et /en/contact.
   Aucune détection automatique : la langue vient uniquement de l'adresse (voir proxy.ts). */
export const langs = ['fr', 'en'] as const;
export type Lang = (typeof langs)[number];

export const isLang = (v: unknown): v is Lang => langs.includes(v as Lang);

/* Chemin d'une page dans une langue : « / », « /contact », « /#audit » → « /fr », « /fr/contact », « /fr#audit ». */
export function localePath(lang: Lang, path: string) {
  if (path === '/') return `/${lang}`;
  if (path.startsWith('/#')) return `/${lang}${path.slice(1)}`;
  return `/${lang}${path}`;
}

/* Chemin sans préfixe de langue, pour construire le lien vers l'autre langue. */
export const stripLang = (pathname: string) => pathname.replace(/^\/(en|fr)(?=\/|$)/, '') || '/';

/* Choix d'un texte selon la langue. */
export const tr = <T,>(lang: Lang, v: { fr: T; en: T }) => v[lang];
