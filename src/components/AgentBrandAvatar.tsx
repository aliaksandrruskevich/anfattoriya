'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ShieldCheck } from 'lucide-react';

interface AgentBrandAvatarProps {
  photo?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  className?: string;
  showBadge?: boolean;
}

const SIZE_DIMENSIONS: Record<NonNullable<AgentBrandAvatarProps['size']>, { w: number; h: number; sizes: string }> = {
  xs: { w: 28, h: 28, sizes: '28px' },
  sm: { w: 40, h: 40, sizes: '40px' },
  md: { w: 56, h: 56, sizes: '56px' },
  lg: { w: 80, h: 80, sizes: '80px' },
  xl: { w: 112, h: 112, sizes: '112px' },
  '2xl': { w: 144, h: 144, sizes: '144px' },
  full: { w: 400, h: 500, sizes: '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px' },
};

const OPTIMIZABLE_HOSTS = new Set([
  'fattoria.by',
  'www.fattoria.by',
  'images.unsplash.com',
  'unsplash.com',
  'realt.by',
  'files.realt.by',
  'ui-avatars.com',
  'randomuser.me',
]);

function canOptimizeImageUrl(src: string): boolean {
  if (src.startsWith('/')) return true;
  try {
    const u = new URL(src);
    return (u.protocol === 'https:' || u.protocol === 'http:') && OPTIMIZABLE_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

export const AgentBrandAvatar: React.FC<AgentBrandAvatarProps> = ({
  photo,
  name = 'Риэлтер',
  size = 'md',
  className = '',
  showBadge = false,
}) => {
  const [hasError, setHasError] = useState(false);

  const trimmedPhoto = photo?.trim() || '';
  const isValidPhoto = Boolean(
    trimmedPhoto !== '' &&
    trimmedPhoto !== 'logo' &&
    !hasError
  );

  const sizeClasses = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-10 h-10 text-xs',
    md: 'w-14 h-14 text-sm',
    lg: 'w-20 h-20 text-base',
    xl: 'w-28 h-28 text-xl',
    '2xl': 'w-36 h-36 text-2xl',
    full: 'w-full h-full text-4xl',
  };

  const dims = SIZE_DIMENSIONS[size];
  const isSmall = size === 'xs' || size === 'sm';
  const isOptimizable = isValidPhoto ? canOptimizeImageUrl(trimmedPhoto) : false;

  return (
    <div 
      className={`
        relative inline-flex items-center justify-center shrink-0 overflow-hidden 
        ${sizeClasses[size]} 
        ${className}
      `}
    >
      {isValidPhoto ? (
        <Image
          src={trimmedPhoto}
          alt={name}
          width={dims.w}
          height={dims.h}
          sizes={dims.sizes}
          quality={80}
          unoptimized={!isOptimizable}
          onError={() => setHasError(true)}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
      ) : (
        /* ===== PREMIUM FALLBACK ===== */
        <div className="w-full h-full bg-gradient-to-br from-neutral-900 via-neutral-950 to-black flex flex-col items-center justify-center relative overflow-hidden">
          
          {/* Тонкая текстура */}
          <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#a78bfa_1px,transparent_1px)] [background-size:16px_16px]" />
          
          {/* Тонкая рамка */}
          <div className="absolute inset-[6px] border border-purple-500/20 rounded-xl pointer-events-none" />

          {isSmall ? (
            <div className="relative z-10 text-center">
              <span className="font-serif font-black text-purple-300 tracking-wider text-[11px]">
                Фаттория
              </span>
            </div>
          ) : (
            <div className="relative z-10 flex flex-col items-center justify-center text-center px-3">
              
              {/* Элегантный монограм */}
              <div className="mb-3">
                <div className="w-14 h-14 md:w-16 md:h-16 rounded-full border border-purple-400/40 flex items-center justify-center bg-purple-500/10">
                  <span className="font-serif font-black text-2xl md:text-3xl text-purple-200 tracking-widest">
                    Фаттория
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-[10px] md:text-xs font-black uppercase tracking-[0.25em] text-purple-300/90">
                  АН Фаттория
                </span>
                <span className="block text-[9px] uppercase tracking-widest text-stone-500 font-medium">
                  Агентство недвижимости
                </span>
              </div>
            </div>
          )}

          {/* Нижняя акцентная линия */}
          <div className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-70" />
        </div>
      )}

      {showBadge && (
        <div 
          className="absolute -bottom-0.5 -right-0.5 bg-purple-500 text-white p-1 rounded-full shadow-lg border-2 border-white z-20"
          title="Аттестованный риэлтер Минюста РБ"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
        </div>
      )}
    </div>
  );
};