import styles from './marketplace-hero.module.css';
import { Bot, Contact, Layers, BookOpen, Coins, Stamp, Trophy, Hourglass, Gamepad2, Disc3, Clapperboard, Library, Palette, Footprints, Package, LayoutGrid } from 'lucide-react';

const banners = {
    'All': ['Find your next great collectible.', 'Discover treasures from every era and every passion.', 'all', LayoutGrid],
    'Toys & Figures': ['Rediscover the joy of collecting.', 'Explore vintage toys, action figures and modern collectibles.', 'toys', Bot],
    'Sports Cards': ['Collect the legends of the game.', 'Discover iconic rookies, rare inserts and favorite players.', 'sports-cards', Contact],
    'Trading Cards': ['Find your next rare pull.', 'Explore trading cards, sealed products and favorite sets.', 'trading-cards', Layers],
    'Comics': ['Discover stories worth collecting.', 'Explore classic issues, key appearances and modern comics.', 'comics', BookOpen],
    'Coins & Currency': ['Own a piece of history.', 'Discover coins, banknotes and numismatic treasures.', 'coins', Coins],
    'Stamps': ['Collect the world, one stamp at a time.', 'Explore historic issues and postal treasures.', 'stamps', Stamp],
    'Sports Memorabilia': ['Own a moment in sports history.', 'Explore jerseys, autographs and sporting keepsakes.', 'memorabilia', Trophy],
    'Antiques & Vintage': ['Discover treasures from another time.', 'Explore objects with stories spanning generations.', 'antiques', Hourglass],
    'Video Games': ['Relive the games that defined generations.', 'Discover classic consoles, games and gaming collectibles.', 'games', Gamepad2],
    'Vinyl & Music': ['Collect the sound of generations.', 'Explore records, music memorabilia and rare releases.', 'music', Disc3],
    'Movies & TV': ['Bring screen history home.', 'Discover props, posters and screen-inspired collectibles.', 'movies', Clapperboard],
    'Books & Magazines': ['Discover stories worth preserving.', 'Explore first editions, vintage publications and more.', 'books', Library],
    'Art': ['Collect what inspires you.', 'Discover prints, originals and collectible artwork.', 'art', Palette],
    'Sneakers': ['Step into sneaker history.', 'Explore iconic silhouettes and collectible releases.', 'sneakers', Footprints],
    'Other Collectibles': ['Discover the extraordinary.', 'Find unusual treasures and unexpected additions.', 'other', Package],
} as const;

const photos = new Set(['all', 'comics', 'sports-cards', 'other']);

export default function MarketplaceHero({ category }: { category: string }) {
    const [headline, description, slug, Icon] = banners[category as keyof typeof banners] ?? banners.All;
    const photo = photos.has(slug);
    return (
        <section className={styles.hero} aria-label={`${category === 'All' ? 'All collectibles' : category} marketplace`}>
            <div className={styles.art} aria-hidden="true">
                {photo ? <img src={`/images/marketplace/${slug}.webp`} alt="" /> : <Icon strokeWidth={0.85} />}
            </div>
            <div className={styles.copy}>
                <span className={styles.eyebrow}>{category === 'All' ? 'Marketplace · All collectibles' : `Marketplace · ${category}`}</span>
                <h1>{headline}</h1>
                <p>{description}</p>
            </div>
        </section>
    );
}
