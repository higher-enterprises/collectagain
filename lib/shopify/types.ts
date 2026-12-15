export type MarketplaceProduct = {
    id: string;
    handle?: string;
    href?: string;
    seller?: string;
    sellerHref?: string;
    name: string;
    category: string;
    year: number | null;
    decade: number | null;
    price: number;
    currency: string;
    image: string | null;
    available: boolean;
    searchText: string;
    metadata?: Record<string, string>;
    subcategory?: string;
};
