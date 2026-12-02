import { NextResponse, type NextRequest } from 'next/server';

/* Langue du site : uniquement par l'adresse (pas de détection navigateur ni de cookie), pour que Google,
   les annonces et les visiteurs voient toujours la même page pour une même URL.
   - Français par défaut, sans préfixe : /, /contact… (servi en interne par /fr) ;
   - Anglais sous /en : /en, /en/contact… ;
   - /fr/... n'est pas une adresse publique : redirection permanente vers l'adresse sans préfixe.
   Les paramètres (gclid, UTM…) sont conservés. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/en(\/|$)/.test(pathname)) return NextResponse.next();

  const url = request.nextUrl.clone();
  if (/^\/fr(\/|$)/.test(pathname)) {
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  url.pathname = `/fr${pathname === '/' ? '' : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Pages seulement : pas l'API, ni les fichiers Next, ni les fichiers statiques (images, vidéos, polices…).
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
