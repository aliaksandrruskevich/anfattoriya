'use client';

import React from 'react';
import { Toaster } from 'react-hot-toast';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import PrivacyBanner from '@/components/PrivacyBanner';
import TimedLeadModal from '@/components/TimedLeadModal';
import { AppProvider, useApp } from './Providers';

function LayoutInner({ children }: { children: React.ReactNode }) {
  const { favorites, toggleFavorite, leads, addLead } = useApp();

  return (
    <div className="relative min-h-screen bg-white flex flex-col justify-between selection:bg-purple-600 selection:text-white antialiased font-sans w-full">
      <Navigation 
        favorites={favorites} 
        toggleFavorite={toggleFavorite} 
        currency="BYN"
        leadsCount={leads.length}
      />
      
      <main className="flex-1 w-full flex flex-col min-h-[50vh]">
        {children}
      </main>
      
      <Footer handleAddLead={addLead} />

      <TimedLeadModal onAddLead={addLead} />

      <PrivacyBanner onOpenPrivacyPolicy={() => {}} />

      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#171412',
            color: '#FAF8FC',
            borderRadius: '14px',
            border: '1px solid rgba(139, 92, 246, 0.35)',
            fontSize: '13px',
            fontWeight: 600,
            padding: '12px 16px',
            boxShadow: '0 18px 40px -12px rgba(0,0,0,0.45)',
          },
          success: {
            iconTheme: {
              primary: '#10B981',
              secondary: '#FFFFFF',
            },
          },
          error: {
            iconTheme: {
              primary: '#F43F5E',
              secondary: '#FFFFFF',
            },
          },
        }}
      />
    </div>
  );
}

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <LayoutInner>{children}</LayoutInner>
    </AppProvider>
  );
}