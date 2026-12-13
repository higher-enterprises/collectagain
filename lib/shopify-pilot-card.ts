export const pilotCard = {
  dealer: 'bigos-collectibles',
  catalogName: '2002-03 Fleer Platinum Finish #68 Mike Miller',
} as const;

export function isPilotProduct(title: string) {
  return /\b2002\s*[-–—/]\s*(?:20)?03\b/i.test(title)
    && /\bfleer\b/i.test(title)
    && /\bplatinum\s+finish\b/i.test(title)
    && /\bmike\s+miller\b/i.test(title)
    && /(?:#\s*|\bcard\s+(?:no\.?\s*)?)68\b|\b68\b(?!\s*\/)/i.test(title);
}
