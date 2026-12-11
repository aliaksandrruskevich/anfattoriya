import React from 'react';
import OurTeamClient from './OurTeamClient';
import { getAgents } from '@/lib/repository';
import { isRealtorAgent } from '@/lib/agentUtils';
import { sanitizeAgentForPublic } from '@/lib/sanitize';
import { isDbMockMode } from '@/lib/db';
import { ensureMockRealtSynced } from '@/lib/data-service';

export const dynamic = 'force-dynamic';

export default async function Page() {
  if (isDbMockMode()) {
    await ensureMockRealtSynced();
  }

  const allAgents = await getAgents();
  const realtors = allAgents.filter(isRealtorAgent).map(sanitizeAgentForPublic);

  return <OurTeamClient initialAgents={realtors} />;
}