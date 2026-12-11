'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import OurTeamPage from '@/components/OurTeamPage';
import { useApp } from '@/app/Providers';
import { getAgentUrl } from '@/lib/routes';
import type { Agent } from '@/types';

interface OurTeamClientProps {
  initialAgents: Agent[];
}

export default function OurTeamClient({ initialAgents }: OurTeamClientProps) {
  const { agents, addLead } = useApp();
  const router = useRouter();
  const nav = (path: string) => router.push(path.startsWith('/') ? path : `/${path}`);

  const resolvedAgents = initialAgents.length > 0 ? initialAgents : agents;

  return (
    <OurTeamPage
      activePage="nasha-komanda"
      navigateTo={nav}
      handleAddLead={addLead}
      agentsList={resolvedAgents}
      onViewProfile={(a) => router.push(getAgentUrl(a))}
    />
  );
}
