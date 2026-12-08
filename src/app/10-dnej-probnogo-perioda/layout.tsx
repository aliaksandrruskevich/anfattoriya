import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Тест-драйв 15 дней',
  description: 'Программа 15 дней тест-драйва услуг АН Фаттория.',
  alternates: {
    canonical: 'https://fattoria.by/15-dnej-probnogo-perioda',
  },
  openGraph: {
    title: 'Тест-драйв 15 дней',
    description: 'Программа 15 дней тест-драйва услуг АН Фаттория.',
    url: 'https://fattoria.by/15-dnej-probnogo-perioda',
    siteName: 'АН Фаттория',
    locale: 'ru_RU',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
