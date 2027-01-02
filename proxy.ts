import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

const PUBLIC_CAPTURE = [/^\/c\/[a-z0-9]+$/, /^\/b\/[a-z0-9]+$/, /^\/api\/public\/captura\/[a-z0-9]+(\/clique)?$/, /^\/api\/public\/bio\/[a-z0-9]+$/];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const logged = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === '/api/login') return NextResponse.next();

  // O manifesto do aplicativo: o navegador o busca sem o cookie, e ele só diz o nome, os ícones e os atalhos.
  if (pathname === '/manifest.webmanifest') return NextResponse.next();

  // Rota pública além do login: a Meta busca a imagem do post por aqui. A rota confere a assinatura e a validade
  // do endereço (lib/publishing/media-token.ts); sem isso ela recusa.
  if (pathname.startsWith('/api/public/media/')) return NextResponse.next();

  // Jobs do agendador do servidor (cron): não há pessoa logada. Cada rota confere o JOBS_SECRET (lib/jobs-auth.ts) e
  // recusa sem ele.
  if (pathname.startsWith('/api/jobs/')) return NextResponse.next();

  // Aprovação do CLIENTE por link, sem login: a página /aprovar/<código> e as rotas /api/public/aprovacao/<código>. O que
  // protege é o código do link (256 bits, só o hash fica no banco); as rotas respondem 404 igual para código errado, cancelado
  // ou vencido. Os cabeçalhos mantêm o endereço fora de buscadores e do cabeçalho Referer.
  if (pathname.startsWith('/aprovar/') || pathname.startsWith('/api/public/aprovacao/')) {
    const res = NextResponse.next();
    res.headers.set('Referrer-Policy', 'no-referrer');
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }

  // Captura de contatos e página da bio, abertas ao público: só estes quatro formatos exatos de endereço. O que protege é
  // o código sorteado, o limite de tentativas e o campo-isca (lib/capture/); link errado ou desativado responde 404 igual.
  if (PUBLIC_CAPTURE.some((pattern) => pattern.test(pathname))) {
    const res = NextResponse.next();
    res.headers.set('Referrer-Policy', 'no-referrer');
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }

  // O aviso de venda do site: sem pessoa logada; a rota confere a assinatura (lib/capture/sales.ts)
  if (pathname === '/api/public/vendas') return NextResponse.next();

  if (pathname === '/login') {
    return logged ? NextResponse.redirect(new URL('/', request.url)) : NextResponse.next();
  }

  if (logged) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  const login = new URL('/login', request.url);
  if (pathname !== '/') login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Tudo, exceto arquivos estáticos do Next e da pasta public.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|woff2?|js|mjs|css|map)$).*)']
};
