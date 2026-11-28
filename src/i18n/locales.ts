export const LOCALES = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt', 'nb', 'nl', 'tr', 'fi', 'ja'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT: Locale = 'en';

// ВКЛЮЧЁННЫЕ языки сайта. Включение языка — одна строка здесь. Сайт показывает только языки, которые уже есть в выпущенном приложении
// (1.0.4: en ru uk de es fr it pl pt). nb nl (1.1.0) и tr fi ja (1.3.0) заложены, но включаются только после слова release, что версия вышла (Кира 28.11).
export const ENABLED: readonly Locale[] = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt'];
export const NAMES: Record<Locale, string> = {
  en: 'English', ru: 'Русский', uk: 'Українська', de: 'Deutsch', es: 'Español', fr: 'Français',
  it: 'Italiano', pl: 'Polski', pt: 'Português', nb: 'Norsk', nl: 'Nederlands', tr: 'Türkçe', fi: 'Suomi', ja: '日本語',
};

// ВРЕМЕННЫЕ подписи навигации для каркаса. Финальные тексты пишет агент Fable, каждый язык проверяет носитель (задание Киры 28.11).
type Nav = {
  about: string; contact: string; tools: string; articles: string; pieces: string;
  news: string; faq: string; privacy: string; soon: string; play: string;
};
export const UI: Record<Locale, Nav> = {
  en: { about: 'About', contact: 'Contact', tools: 'Free tools', articles: 'Guides', pieces: 'Patterns', news: 'News', faq: 'FAQ & support', privacy: 'Privacy', soon: 'This section is being built.', play: 'Get it on Google Play' },
  ru: { about: 'О студии', contact: 'Контакты', tools: 'Онлайн-инструменты', articles: 'Статьи и уроки', pieces: 'Изделия', news: 'Новости', faq: 'Вопросы и поддержка', privacy: 'Конфиденциальность', soon: 'Раздел в разработке.', play: 'Скачать в Google Play' },
  uk: { about: 'Про студію', contact: 'Контакти', tools: 'Онлайн-інструменти', articles: 'Статті та уроки', pieces: 'Вироби', news: 'Новини', faq: 'Питання та підтримка', privacy: 'Конфіденційність', soon: 'Розділ у розробці.', play: 'Завантажити в Google Play' },
  de: { about: 'Über uns', contact: 'Kontakt', tools: 'Kostenlose Tools', articles: 'Anleitungen', pieces: 'Modelle', news: 'Neuigkeiten', faq: 'FAQ & Support', privacy: 'Datenschutz', soon: 'Dieser Bereich entsteht gerade.', play: 'Jetzt bei Google Play' },
  es: { about: 'Sobre nosotros', contact: 'Contacto', tools: 'Herramientas gratis', articles: 'Guías', pieces: 'Prendas', news: 'Novedades', faq: 'Preguntas y soporte', privacy: 'Privacidad', soon: 'Esta sección está en construcción.', play: 'Disponible en Google Play' },
  fr: { about: 'À propos', contact: 'Contact', tools: 'Outils gratuits', articles: 'Guides', pieces: 'Modèles', news: 'Actualités', faq: 'FAQ et assistance', privacy: 'Confidentialité', soon: 'Cette section est en construction.', play: 'Disponible sur Google Play' },
  it: { about: 'Chi siamo', contact: 'Contatti', tools: 'Strumenti gratuiti', articles: 'Guide', pieces: 'Modelli', news: 'Novità', faq: 'FAQ e supporto', privacy: 'Privacy', soon: 'Questa sezione è in costruzione.', play: 'Disponibile su Google Play' },
  pl: { about: 'O nas', contact: 'Kontakt', tools: 'Darmowe narzędzia', articles: 'Poradniki', pieces: 'Wzory', news: 'Aktualności', faq: 'FAQ i pomoc', privacy: 'Prywatność', soon: 'Ta sekcja jest w budowie.', play: 'Pobierz z Google Play' },
  pt: { about: 'Sobre', contact: 'Contacto', tools: 'Ferramentas grátis', articles: 'Guias', pieces: 'Peças', news: 'Novidades', faq: 'FAQ e suporte', privacy: 'Privacidade', soon: 'Esta secção está em construção.', play: 'Disponível no Google Play' },
  nb: { about: 'Om oss', contact: 'Kontakt', tools: 'Gratis verktøy', articles: 'Guider', pieces: 'Plagg', news: 'Nyheter', faq: 'FAQ og støtte', privacy: 'Personvern', soon: 'Denne delen er under bygging.', play: 'Last ned på Google Play' },
  nl: { about: 'Over ons', contact: 'Contact', tools: 'Gratis tools', articles: 'Gidsen', pieces: 'Patronen', news: 'Nieuws', faq: 'FAQ en support', privacy: 'Privacy', soon: 'Dit onderdeel is in aanbouw.', play: 'Download op Google Play' },
  tr: { about: 'Hakkımızda', contact: 'İletişim', tools: 'Ücretsiz araçlar', articles: 'Rehberler', pieces: 'Modeller', news: 'Haberler', faq: 'SSS ve destek', privacy: 'Gizlilik', soon: 'Bu bölüm hazırlanıyor.', play: 'Google Play'den indir' },
  fi: { about: 'Tietoa meistä', contact: 'Yhteystiedot', tools: 'Ilmaiset työkalut', articles: 'Oppaat', pieces: 'Mallit', news: 'Uutiset', faq: 'UKK ja tuki', privacy: 'Tietosuoja', soon: 'Tämä osio on työn alla.', play: 'Lataa Google Playsta' },
  ja: { about: '会社概要', contact: 'お問い合わせ', tools: '無料ツール', articles: 'ガイド', pieces: '編み図', news: 'お知らせ', faq: 'FAQ・サポート', privacy: 'プライバシー', soon: 'このセクションは準備中です。', play: 'Google Play で入手' },
};

// Адрес страницы на языке: en — без префикса, остальные — /<lang>/...
export function href(locale: Locale, path: string): string {
  const clean = path === '/' ? '/' : path.replace(/\/$/, '') + '/';
  if (locale === DEFAULT) return clean;
  return '/' + locale + (clean === '/' ? '/' : clean);
}
