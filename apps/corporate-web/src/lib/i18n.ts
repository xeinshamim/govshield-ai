export const SUPPORTED_LOCALES = ['bn', 'en'] as const;
export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SiteLocale = 'bn';

export function isValidLocale(value: string): value is SiteLocale {
  return value === 'bn' || value === 'en';
}

export function switchLocalePath(pathname: string, nextLocale: SiteLocale): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  if (cleanPath === '/privacy' || cleanPath === '/terms') {
    return `/${nextLocale}${cleanPath}`;
  }
  const match = cleanPath.match(/^\/(bn|en)(\/.*)?$/);
  if (match) {
    const rest = match[2] ?? '';
    return `/${nextLocale}${rest}`;
  }
  return `/${nextLocale}`;
}
