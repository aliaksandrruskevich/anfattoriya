'use client';

import React, { useState } from 'react';
import { Plus, RefreshCw, Star, Trash } from 'lucide-react';
import type { Review } from '../../types';

interface ReviewsTabProps {
  adminReviews: Review[];
  setAdminReviews: React.Dispatch<React.SetStateAction<Review[]>>;
  isLoadingReviews: boolean;
  loadAdminReviews: () => Promise<void>;
  setReviewsList?: (list: Review[]) => void;
  reloadPublicData?: () => Promise<void>;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export function ReviewsTab({
  adminReviews,
  setAdminReviews,
  isLoadingReviews,
  loadAdminReviews,
  setReviewsList,
  reloadPublicData,
  showCrmToast,
}: ReviewsTabProps) {
  const [crmReviewAuthor, setCrmReviewAuthor] = useState('');
  const [crmReviewRole, setCrmReviewRole] = useState('');
  const [crmReviewRating, setCrmReviewRating] = useState(5);
  const [crmReviewText, setCrmReviewText] = useState('');
  const [isSavingCrmReview, setIsSavingCrmReview] = useState(false);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <h3 className="text-2xl md:text-3xl font-black text-neutral-950 tracking-tight">
            Отзывы клиентов на сайте
          </h3>
          <p className="text-neutral-500 font-medium text-xs md:text-sm mt-1">
            Новые отзывы со страницы /otzyvy-klientov попадают на премодерацию. Нажмите
            «Опубликовать», чтобы отзыв появился на сайте.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdminReviews()}
          disabled={isLoadingReviews}
          className="px-4 py-2.5 bg-white border border-stone-200 hover:border-purple-400 text-stone-800 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReviews ? 'animate-spin' : ''}`} />
          <span>Обновить список</span>
        </button>
      </div>

      {/* Add new review form in CRM */}
      <div className="bg-stone-50/70 p-6 rounded-2xl border border-stone-200 space-y-4">
        <h4 className="text-sm font-black uppercase text-neutral-900 tracking-wider flex items-center gap-2">
          <Plus className="w-4 h-4 text-purple-600" />
          Добавить отзыв вручную
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider mb-1">
              Автор отзыва *
            </label>
            <input
              type="text"
              value={crmReviewAuthor}
              onChange={(e) => setCrmReviewAuthor(e.target.value)}
              placeholder="Имя или семья"
              className="w-full bg-white border border-stone-200 rounded-lg px-3.5 py-2.5 text-xs font-bold text-neutral-900 outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider mb-1">
              Услуга / сделка
            </label>
            <input
              type="text"
              value={crmReviewRole}
              onChange={(e) => setCrmReviewRole(e.target.value)}
              placeholder="Например: Продажа 2-к квартиры"
              className="w-full bg-white border border-stone-200 rounded-lg px-3.5 py-2.5 text-xs font-bold text-neutral-900 outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider mb-1">
              Оценка (1–5)
            </label>
            <select
              value={crmReviewRating}
              onChange={(e) => setCrmReviewRating(Number(e.target.value))}
              className="w-full bg-white border border-stone-200 rounded-lg px-3.5 py-2.5 text-xs font-bold text-neutral-900 outline-none focus:border-purple-500"
            >
              <option value={5}>5 звёзд</option>
              <option value={4}>4 звезды</option>
              <option value={3}>3 звезды</option>
              <option value={2}>2 звезды</option>
              <option value={1}>1 звезда</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider mb-1">
            Текст отзыва *
          </label>
          <textarea
            rows={3}
            value={crmReviewText}
            onChange={(e) => setCrmReviewText(e.target.value)}
            placeholder="Текст отзыва клиента..."
            className="w-full bg-white border border-stone-200 rounded-lg px-3.5 py-2.5 text-xs text-neutral-900 outline-none focus:border-purple-500 resize-none"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={isSavingCrmReview}
            onClick={async () => {
              if (!crmReviewAuthor.trim() || !crmReviewText.trim()) {
                showCrmToast('Укажите автора и текст отзыва', 'error');
                return;
              }
              setIsSavingCrmReview(true);
              try {
                const res = await fetch('/api/reviews', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    author: crmReviewAuthor.trim(),
                    role: crmReviewRole.trim() || 'Клиент',
                    rating: crmReviewRating,
                    text: crmReviewText.trim(),
                    date: new Date().toLocaleDateString('ru-RU'),
                    published: true,
                  }),
                });
                const data = await res.json().catch(() => null);
                if (!res.ok) throw new Error(data?.error || 'Ошибка сохранения');
                setAdminReviews((prev) => [data, ...prev]);
                setCrmReviewAuthor('');
                setCrmReviewRole('');
                setCrmReviewRating(5);
                setCrmReviewText('');
                if (reloadPublicData) await reloadPublicData();
                showCrmToast('Отзыв сохранён и опубликован на сайте', 'success');
              } catch (err: any) {
                showCrmToast(err?.message || 'Ошибка сохранения отзыва', 'error');
              } finally {
                setIsSavingCrmReview(false);
              }
            }}
            className="px-6 py-2.5 bg-neutral-950 hover:bg-purple-600 disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer"
          >
            {isSavingCrmReview ? 'Сохранение...' : 'Опубликовать отзыв'}
          </button>
        </div>
      </div>

      {/* List of reviews */}
      <div className="space-y-3">
        {adminReviews.length === 0 ? (
          <div className="p-10 text-center bg-white rounded-2xl border border-stone-200 text-stone-500 text-sm">
            Отзывов пока нет
          </div>
        ) : (
          adminReviews.map((rev) => {
            const isPub = rev.published !== false;
            return (
              <div
                key={rev.id}
                className="p-5 bg-white rounded-2xl border border-stone-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xs"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-neutral-950">{rev.author}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-100 text-stone-600">
                      {rev.role || 'Клиент'}
                    </span>
                    <span className="text-[10px] text-stone-400 font-mono">{rev.date}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-600 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {rev.rating}/5
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        isPub
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}
                    >
                      {isPub ? 'Опубликован' : 'На модерации'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">{rev.text}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch(`/api/reviews/${encodeURIComponent(rev.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ published: !isPub }),
                        });
                        if (!res.ok) throw new Error('Не удалось обновить статус');
                        const nextList = adminReviews.map((item) =>
                          item.id === rev.id ? { ...item, published: !isPub } : item
                        );
                        setAdminReviews(nextList);
                        if (setReviewsList) {
                          await reloadPublicData?.();
                        }
                        showCrmToast(
                          !isPub ? 'Отзыв опубликован на сайте' : 'Отзыв скрыт с сайта',
                          'success'
                        );
                      } catch (err: any) {
                        showCrmToast(err?.message || 'Ошибка обновления', 'error');
                      }
                    }}
                    className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider rounded-lg transition-colors cursor-pointer ${
                      isPub
                        ? 'bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-800'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isPub ? 'Скрыть' : 'Опубликовать'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Удалить отзыв от «${rev.author}»?`)) return;
                      try {
                        const res = await fetch(`/api/reviews/${encodeURIComponent(rev.id)}`, {
                          method: 'DELETE',
                        });
                        if (!res.ok) throw new Error('Не удалось удалить отзыв');
                        setAdminReviews((prev) => prev.filter((item) => item.id !== rev.id));
                        if (reloadPublicData) await reloadPublicData();
                        showCrmToast('Отзыв удалён', 'success');
                      } catch (err: any) {
                        showCrmToast(err?.message || 'Ошибка удаления', 'error');
                      }
                    }}
                    className="p-2 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg transition-all cursor-pointer"
                    title="Удалить отзыв"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
