import { NextResponse, type NextRequest } from 'next/server';

/* Langue du site : uniquement par l'adresse, /fr/... ou /en/... (pas de détection navigateur ni de cookie),
   pour que Google, les annonces et les visiteurs voient toujours la même page pour une même URL.
   Une adresse sans langue (/, /contact, anciens liens) est redirigée de façon permanente vers le français,
   en gardant les paramètres (gclid, UTM…). */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/(fr|en)(\/|$)/.test(pathname)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = pathname === '/' ? '/fr' : `/fr${pathname}`;
  return NextResponse.redirect(url, 308);
}

export const config = {
  // Pages seulement : pas l'API, ni les fichiers Next, ni les fichiers statiques (images, vidéos, polices…).
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
