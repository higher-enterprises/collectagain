export const subcategories: Record<string, readonly string[]> = {
 'Sports Cards': ['Baseball','Basketball','Football','Hockey','Soccer','Wrestling','Racing','Golf','Tennis','Boxing','MMA','Other Sports'],
 'Trading Cards': ['Pokémon','Magic','Yu-Gi-Oh!','Lorcana','Other Trading Cards'],
 'Toys & Figures': ['Action Figures','Diecast','Vintage Toys','Dolls','Model Kits'],
 'Comics': ['Superhero','Manga','Independent','Graphic Novels'],
 'Coins & Currency': ['US Coins','World Coins','Paper Money'],
 'Stamps': ['US Stamps','International Stamps'],
 'Sports Memorabilia': ['Autographs','Jerseys','Equipment','Photographs'],
 'Antiques & Vintage':['Furniture','Advertising','Decorative Arts'],
 'Video Games':['Consoles','Games','Accessories'],
 'Vinyl & Music':['Vinyl Records','CDs','Music Memorabilia'],
 'Movies & TV':['Props','Posters','Autographs'],
 'Books & Magazines':['Books','Magazines','First Editions'],
 'Art':['Paintings','Prints','Sculptures'],
 'Sneakers':['Basketball Shoes','Running Shoes','Lifestyle Shoes'],
 'Other Collectibles':['Historical Memorabilia','Political Memorabilia','Advertising'],
};
export function validSubcategory(category: string, value: string) { return (subcategories[category] ?? []).includes(value) ? value : ''; }
export function ebaySportAspect(category:string, child:string) {
 if(category !== 'Sports Cards' || !validSubcategory(category,child) || child === 'Other Sports') return undefined;
 return child === 'Racing' ? 'Auto Racing' : child === 'MMA' ? 'Mixed Martial Arts (MMA)' : child;
}
