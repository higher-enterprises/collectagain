import PublicCollections from "@/components/public-collections";
import SectionShell from '@/components/section-shell';
import BrowsePage from '@/components/browse-page';
import {categories} from '@/lib/catalog';
export default function Home(){return <SectionShell title="Collectible categories" options={categories} placeholder="Search collectibles, collections and collectors..." eras><BrowsePage/><PublicCollections/></SectionShell>}
