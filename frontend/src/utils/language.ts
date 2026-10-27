export const browserLanguage = (): "en" | "bn" => {
  if (typeof document === 'undefined') return 'en';
  return document.documentElement.lang === 'bn' ? 'bn' : 'en';
};
