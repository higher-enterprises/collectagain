import type { NextConfig } from 'next';
const config: NextConfig = {
    async redirects() {
        return [
            { source: '/', has: [{ type: 'host', value: 'manage.collectagain.com' }], destination: '/management', permanent: false },
            { source: '/login', has: [{ type: 'host', value: 'manage.collectagain.com' }], destination: '/management', permanent: false },
            
            

            {
                source: '/',
                has: [
                    {
                        type: 'host',
                        value: 'business.collectagain.com',
                    },
                ],
                destination: '/business/login',
                permanent: false,
            },

            // COLLECT AGAIN SILENT LAUNCH
            ...(['wallet'] as const)
                .filter(section => (process.env.COLLECTAGAIN_COMING_SOON ?? 'wallet').split(',').map(v => v.trim()).includes(section))
                .map(section => ({ source: `/${section}/:path*`, destination: `/coming-soon/${section}`, permanent: false })),

            { source: '/directory/:path*', destination: '/pros/:path*', permanent: true },
            { source: '/social', destination: '/community', permanent: true },
            { source: '/calendar', destination: '/community/calendar', permanent: true },
            { source: '/trademats/:path*', destination: '/tradespace/:path*', permanent: true },
            { source: '/collections', destination: '/home', permanent: true },
            { source: '/discover', destination: '/eras', permanent: true },
        ];
    },
};
export default config;
