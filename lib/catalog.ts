const marketplaceCategories = ['Toys & Figures', 'Sports Cards', 'Trading Cards', 'Comics', 'Coins & Currency', 'Stamps', 'Sports Memorabilia', 'Antiques & Vintage', 'Video Games', 'Vinyl & Music', 'Movies & TV', 'Books & Magazines', 'Art', 'Sneakers', 'Other Collectibles'] as const;
export type MarketplaceCategory = (typeof marketplaceCategories)[number];
export const categories: string[] = [...marketplaceCategories];
export const products = [
    { id: 'batman', name: 'Vintage Batman action figure', subcategory: 'Action Figures', category: 'Toys & Figures', year: 1966, price: 149 },
    { id: 'card', name: '1986 Fleer Michael Jordan #57', subcategory: 'Basketball', category: 'Sports Cards', year: 1986, price: 2495 },
    { id: 'starwars', name: 'Kenner Darth Vader', subcategory: 'Action Figures', category: 'Toys & Figures', year: 1978, price: 299 },
    { id: 'console', name: 'Nintendo Entertainment System', subcategory: 'Consoles', category: 'Video Games', year: 1985, price: 189 },
    { id: 'car', name: 'Vintage Camaro die-cast', subcategory: 'Diecast', category: 'Toys & Figures', year: 1968, price: 89 },
    { id: 'comic', name: 'Amazing Spider-Man #300', subcategory: 'Superhero', category: 'Comics', year: 1988, price: 1750 }
];
