import type { LocaleCode } from '../types/tool';

// Time zones are hints only. Ambiguous regions fall back to the browser language.
const zones: Partial<Record<LocaleCode, string>> = {
  en: 'Kolkata Calcutta New_York Detroit Chicago Denver Phoenix Los_Angeles Anchorage Honolulu London Dublin Sydney Toronto Vancouver Indianapolis Louisville Boise Juneau Nome Adak',
  zh: 'Shanghai Chongqing Urumqi Harbin Taipei Hong_Kong Macau',
  ja: 'Tokyo',
  ko: 'Seoul',
  th: 'Bangkok',
  es: 'Madrid Mexico_City Bogota Lima Santiago Buenos_Aires Caracas Montevideo Guatemala Havana',
  fr: 'Paris Monaco',
  de: 'Berlin Vienna',
  pt: 'Lisbon Sao_Paulo',
  ru: 'Moscow Yekaterinburg Novosibirsk Vladivostok',
  pl: 'Warsaw',
  nl: 'Amsterdam',
  vi: 'Ho_Chi_Minh Saigon',
  id: 'Jakarta Makassar Jayapura Pontianak',
  ur: 'Karachi',
  bn: 'Dhaka',
  ar: 'Riyadh Baghdad Cairo Dubai Amman Beirut Qatar Kuwait',
  it: 'Rome Vatican San_Marino',
  tr: 'Istanbul',
  uk: 'Kyiv Kiev',
  sv: 'Stockholm',
  cs: 'Prague',
  el: 'Athens',
  ro: 'Bucharest',
};
export function regionalLocale(zone: string, language: string): LocaleCode {
  const city = zone.split('/').pop();
  if (!city || /^(US\/|America\/(Indiana|Kentucky|North_Dakota)\/)/.test(zone)) return 'en';
  for (const [code, cities] of Object.entries(zones)) {
    if (cities.split(' ').includes(city)) return code as LocaleCode;
  }
  const lang = language.split('-')[0].toLowerCase();
  return Object.hasOwn(zones, lang) && zone.includes('/') && !zone.startsWith('Etc/')
    ? (lang as LocaleCode)
    : 'en';
}
