import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '15 дней тест-драйва услуг риэлтера',
  description: '15 дней тест-драйва услуг риэлтера АН Фаттория в Минске.',
  alternates: {
    canonical: 'https://fattoria.by/15-dnej-probnogo-perioda',
  },
  openGraph: {
    title: '15 дней тест-драйва услуг риэлтера',
    description: '15 дней тест-драйва услуг риэлтера АН Фаттория в Минске.',
    url: 'https://fattoria.by/15-dnej-probnogo-perioda',
    siteName: 'АН Фаттория',
    locale: 'ru_RU',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
