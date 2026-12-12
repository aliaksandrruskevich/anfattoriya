'use client';

import CatalogPage from '@/components/CatalogPage';
import { useApp } from '../Providers';
import { useRouter } from 'next/navigation';
import { getAgentUrl } from '@/lib/routes';
import { isPublicProperty } from '@/lib/sanitize';

export default function Catalog() {
  const { agents, properties, addLead, favorites, toggleFavorite } = useApp();
  const router = useRouter();

  // Показываем только активные публичные объекты: status=active, опубликованы, не закрытая база.
  const publicProperties = properties.filter(isPublicProperty);

  return (
    <CatalogPage
      activePage="catalog"
      navigateTo={(path) => router.push(path.startsWith('/') ? path : `/${path}`)}
      handleAddLead={addLead}
      favorites={favorites}
      toggleFavorite={toggleFavorite}
      comparisonIds={[]}
      toggleComparison={() => {}}
      properties={publicProperties}
      selectedProperty={null}
      onSelectProperty={(p) => router.push(p ? `/object/${p.slug || p.id}` : '/catalog')}
      onViewProfile={(agent) => router.push(getAgentUrl(agent))}
      agentsList={agents}
    />
  );
}