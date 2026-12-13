import type { Listing } from './directory';

export const directoryStates = Object.entries({
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois',
  IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan',
  MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
  NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota',
  OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
});

const normalize = (value?: string | null) => (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const stateCodes = new Map(directoryStates.flatMap(([code,name]) =>
  [[code.toLowerCase(),code],[normalize(name),code]] as [string,string][]
));

export function stateCode(value?: string | null) {
  return stateCodes.get(normalize(value)) ?? '';
}

export function initialDirectoryLocation({city, state, location}: {
  city?: string; state?: string; location?: string;
}) {
  if (city !== undefined || state !== undefined) {
    return {city: city?.trim() ?? '', state: stateCode(state)};
  }
  const input = location?.trim() ?? '';
  const region = stateCode(input);
  if (region) return {city: '', state: region};
  const [place, suffix] = input.split(/,\s*/, 2);
  if (suffix && stateCode(suffix)) return {city: place, state: stateCode(suffix)};
  return {city: input, state: ''};
}

export function matchesDirectoryLocation(listing: Listing, input: string, state: string, exactCity = false) {
  const city = normalize(input);
  if (!city && !state) return true;
  const isZip = /^\d{1,5}(?:-\d{0,4})?$/.test(city);
  return [listing, ...(listing.directory_locations ?? [])].some(location => {
    if (state && stateCode(location.region) !== state) return false;
    if (!city) return true;
    if (isZip) return normalize(location.postal_code).startsWith(city);
    const name = normalize(location.city);
    return exactCity ? name === city : name.startsWith(city);
  });
}

export function getBrowserPosition() {
  return new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {timeout: 8000, maximumAge: 300000});
  });
}

export async function lookupDirectoryLocation(
  coords: GeolocationCoordinates, token: string, signal: AbortSignal, types = 'place,region',
) {
  const query = new URLSearchParams({
    longitude: String(coords.longitude), latitude: String(coords.latitude),
    country: 'us', types, access_token: token,
  });
  const response = await fetch('https://api.mapbox.com/search/geocode/v6/reverse?' + query, {signal});
  if (!response.ok) throw new Error('Location lookup failed');
  type Place = {name?: string; region_code?: string; feature_type?: string};
  const data: {features?: {properties: Place & {context?: {place?: Place; region?: Place; postcode?: Place}}}[]} = await response.json();
  const features = data.features?.map(feature => feature.properties) ?? [];
  const place = features.find(feature => feature.feature_type === 'place');
  const region = place?.context?.region ?? features.find(feature => feature.feature_type === 'region');
  const postcode = features.find(feature => feature.feature_type === 'postcode')
    ?? features.find(feature => feature.context?.postcode)?.context?.postcode;
  const zip = postcode?.name?.match(/^(\d{5})(?:-\d{4})?$/)?.[1] ?? '';
  return {city: place?.name ?? '', state: stateCode(region?.region_code || region?.name), zip};
}
