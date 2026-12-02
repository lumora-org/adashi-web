import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED = ['/dashboard', '/groups', '/payouts', '/receipts', '/notifications', '/profile', '/billing'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = request.cookies.get('adashi_session')?.value;
  const isProtected = PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminLogin = pathname === '/admin/login';

  if ((isProtected || isAdmin) && !isAdminLogin && !session) {
    const url = request.nextUrl.clone();
    url.pathname = isAdmin ? '/admin/login' : '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  if (isAdminLogin && session) {
    const url = request.nextUrl.clone();
    url.pathname = '/admin';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/groups/:path*', '/payouts/:path*', '/receipts/:path*', '/notifications/:path*', '/profile/:path*', '/billing/:path*', '/admin/:path*', '/admin'],
};
