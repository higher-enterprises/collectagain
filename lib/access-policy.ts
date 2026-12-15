export type AccessLevel = 'public' | 'registered' | 'member' | 'disabled';
export type Membership = 'visitor' | 'registered' | 'member' | 'admin';
export function routeAccess(path: string): AccessLevel {
    if (path === '/' || path === '/home' || path === '/discover' || path === '/eras' || path.startsWith('/era/')) return 'public';
    if (path.startsWith('/business/verify')) return 'public';
    if (path.startsWith('/pros/my-businesses')) return 'registered';
    if (path === '/my-account' || path.startsWith('/my-account/') || path === '/my-businesses') return 'registered';
    if (/^\/newsroom\/(story|stories|beyond)(?:\/|$)/.test(path)) return 'member';
    if (/^\/(pros|auctions|marketplace|newsroom|catalog|coming-soon)(?:\/|$)/.test(path)) return 'public';
    return 'member';
}
export function permits(level: AccessLevel, membership: Membership) {
    return level === 'public' || (level !== 'disabled' && (membership === 'admin' || membership === 'member' || (level === 'registered' && membership === 'registered')));
}
