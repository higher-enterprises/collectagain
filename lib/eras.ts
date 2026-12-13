export const decades = Array.from({length: Math.floor(new Date().getFullYear()/10)-179}, (_,i)=>1800+i*10).reverse();
export function parseEra(value: unknown): number|null { return typeof value==='string' && /^\d{4}s$/.test(value) && decades.includes(parseInt(value,10)) ? parseInt(value,10):null; }
export function eraHref(path:string, decade:number){return `${path}?era=${decade}s`;}
export function yearMatches(title:string, decade:number){const years=title.match(/\b(?:18|19|20)\d{2}\b/g)?.map(Number)??[];return years.length>0&&years.every(y=>y>=decade&&y<decade+10);}
