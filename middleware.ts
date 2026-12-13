import { NextRequest, NextResponse } from 'next/server';
const business = 'business.collectagain.com';
const collector = 'www.collectagain.com';
export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') || '').split(':')[0].toLowerCase();
  const path = req.nextUrl.pathname;
  const url = req.nextUrl.clone();
  if (host === business) {
    const aliases: Record<string, string> = { '/': '/business/login', '/login': '/business/login', '/dashboard': '/pros/my-businesses', '/verify': '/business/verify', '/claim': '/business/verify', '/register': '/business/verify' };
    if (aliases[path]) { url.pathname = aliases[path]; return NextResponse.redirect(url); }
    if (path === '/business/login' || path === '/business/verify' || path === '/pros/my-businesses' || path === '/forgot-password' || path === '/reset-password' || path === '/auth/callback' || path.startsWith('/api/')) return NextResponse.next();
    url.hostname = collector; url.protocol = 'https:'; url.port = ''; return NextResponse.redirect(url);
  }
  if ((host === collector || host === 'collectagain.com') && ['/business/login','/business/verify','/pros/my-businesses'].includes(path)) {
    url.hostname = business; url.protocol = 'https:'; url.port = ''; return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[^/]+$).*)'] };
