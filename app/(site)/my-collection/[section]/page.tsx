import { redirect } from 'next/navigation';

export default async function Page({ params }: { params: Promise<{section: string}> }) {
    const { section } = await params;
    redirect(section === 'want-list' ? '/tradespace/want-lists' : '/my-profile');
}
