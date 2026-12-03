import ClubDirectory from '@/components/club-directory';
export default async function Page({params}:{params:Promise<{id:string}>}){const {id}=await params;return <ClubDirectory initialClub={id}/>;}
