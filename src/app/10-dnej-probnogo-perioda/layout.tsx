import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '15 дней тест-драйва услуг риэлтера',
  description: 'Мы подписываем договор на 15 дней. Если за это время клиент не удовлетворен результатом, он может расторгнуть договор без каких-либо обязательств.',
  alternates: {
    canonical: 'https://fattoria.by/15-dnej-probnogo-perioda',
  },
  openGraph: {
    title: '15 дней тест-драйва услуг риэлтера',
    description: 'Мы подписываем договор на 15 дней. Если за это время клиент не удовлетворен результатом, он может расторгнуть договор без каких-либо обязательств.',
    url: 'https://fattoria.by/15-dnej-probnogo-perioda',
    siteName: 'АН Фаттория',
    locale: 'ru_RU',
    type: 'website',
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
