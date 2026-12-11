'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CrmPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function CrmPagination({ currentPage, totalPages, onPageChange }: CrmPaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-stone-200/60 pt-5 mt-6">
      <div className="text-xs text-stone-500 font-semibold font-sans">
        Страница <span className="font-extrabold text-neutral-800">{currentPage}</span> из{' '}
        <span className="font-extrabold text-neutral-800">{totalPages}</span>
      </div>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="p-1.5 rounded-lg border border-stone-250 text-stone-600 hover:bg-stone-100/50 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all outline-none"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
          if (
            totalPages > 6 &&
            Math.abs(pageNum - currentPage) > 1 &&
            pageNum !== 1 &&
            pageNum !== totalPages
          ) {
            if (pageNum === 2 && currentPage > 3) {
              return (
                <span key={pageNum} className="px-1.5 text-stone-400 self-center font-bold">
                  ...
                </span>
              );
            }
            if (pageNum === totalPages - 1 && currentPage < totalPages - 2) {
              return (
                <span key={pageNum} className="px-1.5 text-stone-400 self-center font-bold">
                  ...
                </span>
              );
            }
            return null;
          }
          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              className={`w-7 h-7 flex items-center justify-center text-xs rounded-lg font-black transition-all cursor-pointer outline-none ${
                currentPage === pageNum
                  ? 'bg-purple-500 text-neutral-950 font-black shadow-sm'
                  : 'border border-stone-200 hover:bg-stone-50 text-stone-600'
              }`}
            >
              {pageNum}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="p-1.5 rounded-lg border border-stone-250 text-stone-600 hover:bg-stone-100/50 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all outline-none"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
