import { ebay } from './ebay';
import type { AuctionProvider } from './types';
export const providers:Record<string,AuctionProvider>={ebay};
