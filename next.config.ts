import type { NextConfig } from 'next';
const config: NextConfig = {
    async redirects() {
        return [
            { source: '/social', destination: '/community', permanent: true },
            { source: '/calendar', destination: '/community/calendar', permanent: true },
            { source: '/trademats/:path*', destination: '/tradespace/:path*', permanent: true },
            { source: '/collections', destination: '/', permanent: true },
            { source: '/discover', destination: '/', permanent: true },
        ];
    },
};
export default config;
