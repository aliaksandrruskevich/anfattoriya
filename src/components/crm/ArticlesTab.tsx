'use client';

import React, { useState } from 'react';
import { Edit3, Eye, FileEdit, Image as ImageIcon, Trash, Upload } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import type { Article } from '../../types';
import { isSafeHref, sanitizeRichHtml } from '../../lib/sanitize';

interface ArticlesTabProps {
  articlesList: Article[];
  setArticlesList: (list: Article[]) => void;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export function ArticlesTab({ articlesList, setArticlesList, showCrmToast }: ArticlesTabProps) {
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [newArticleSnippet, setNewArticleSnippet] = useState('');
  const [newArticleContent, setNewArticleContent] = useState('');
  const [newArticleCategory, setNewArticleCategory] = useState<'news' | 'tips' | 'legal'>('news');
  const [newArticlePhoto, setNewArticlePhoto] = useState('');
  const [articleEditorTab, setArticleEditorTab] = useState<'edit' | 'preview'>('edit');

  return (
    <div className="space-y-12 animate-fade-in font-sans text-xs">
      {/* Title Header */}
      <div className="space-y-1">
        <span className="text-[10px] uppercase font-mono font-bold text-purple-600 tracking-widest">
          Контент-Маркетинг & Экспертность
        </span>
        <h3 className="text-lg font-black uppercase text-neutral-900 tracking-wider">
          Управление публикациями и новостями
        </h3>
        <p className="text-xs text-neutral-500 leading-relaxed font-medium max-w-3xl">
          Напишите экспертную статью или новость. Она мгновенно отобразится в публичном разделе
          «Новости недвижимости» на главной и во всех сервисных ветках.
        </p>
      </div>

      {/* Add/Edit form */}
      <div className="space-y-6 pt-2 bg-stone-50/60 p-6 rounded-2xl border border-stone-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <h4 className="text-sm font-black uppercase text-neutral-900 tracking-wider flex items-center gap-2">
              <FileEdit className="w-4 h-4 text-purple-600" />
              {editingArticleId ? 'Редактировать статью' : 'Создать новую публикацию'}
            </h4>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              Публикация с поддержкой фото, заголовков, цитат и Markdown-разметки
            </p>
          </div>

          {/* Mode switcher: Editor vs Preview */}
          <div className="flex items-center bg-white border border-stone-200 rounded-lg p-1 shrink-0 shadow-xs">
            <button
              type="button"
              onClick={() => setArticleEditorTab('edit')}
              className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                articleEditorTab === 'edit'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <FileEdit className="w-3 h-3" /> Редактор
            </button>
            <button
              type="button"
              onClick={() => setArticleEditorTab('preview')}
              className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                articleEditorTab === 'preview'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Eye className="w-3 h-3" /> Предпросмотр
            </button>
          </div>
        </div>

        {articleEditorTab === 'edit' ? (
          <div className="space-y-5">
            {/* Title and Category */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider">
                  Заголовок статьи <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Например: Как безопасно продать квартиру в Минске в 2026 году"
                  value={newArticleTitle}
                  onChange={(e) => setNewArticleTitle(e.target.value)}
                  className="w-full bg-white border border-stone-200 rounded-lg text-neutral-900 px-3.5 py-2.5 text-xs font-bold focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none transition-all shadow-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider">
                  Категория
                </label>
                <select
                  value={newArticleCategory}
                  onChange={(e) =>
                    setNewArticleCategory(e.target.value as 'news' | 'tips' | 'legal')
                  }
                  className="w-full bg-white border border-stone-200 rounded-lg text-neutral-900 px-3.5 py-2.5 text-xs font-bold focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none cursor-pointer transition-all shadow-xs"
                >
                  <option value="news">Анализ рынка</option>
                  <option value="tips">Советы эксперта</option>
                  <option value="legal">Законодательство</option>
                </select>
              </div>
            </div>

            {/* Article Cover Photo */}
            <div className="space-y-2 bg-white p-4 rounded-xl border border-stone-200/90 shadow-xs">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-neutral-600 font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                  Главное фото / Обложка статьи
                </label>
                {newArticlePhoto && (
                  <button
                    type="button"
                    onClick={() => setNewArticlePhoto('')}
                    className="text-[10px] text-rose-500 hover:text-rose-700 font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Удалить фото
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="flex-1 space-y-2 w-full">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Вставьте прямую ссылку на фото (URL) или выберите файл справа..."
                      value={newArticlePhoto}
                      onChange={(e) => setNewArticlePhoto(e.target.value)}
                      className="flex-1 bg-stone-50 border border-stone-200 rounded-lg text-neutral-900 px-3 py-2 text-xs font-mono focus:border-purple-500 outline-none transition-colors"
                    />
                    <label className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-neutral-800 text-[11px] font-bold rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Загрузить фото</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              if (ev.target?.result) setNewArticlePhoto(ev.target.result as string);
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  </div>

                  {/* Presets */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[10px] text-neutral-400 font-medium">Быстрый выбор:</span>
                    {[
                      { label: '🏙️ Минск-Мир', url: '/photo/hero-city.jpg' },
                      { label: '🏡 Коттедж', url: '/photo/hero-cottage.jpg' },
                      { label: '⚖️ Законы / Юрист', url: '/photo/zakon.jpg' },
                      { label: '🛋️ Интерьер', url: '/photo/hero-interior.jpg' },
                      { label: '🔑 Сделка', url: '/photo/contract-hero.jpg' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setNewArticlePhoto(preset.url)}
                        className="text-[10px] px-2 py-0.5 bg-stone-100 hover:bg-purple-100 hover:text-purple-800 text-stone-700 rounded-md transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cover preview thumbnail */}
                {newArticlePhoto ? (
                  <div className="relative w-32 h-20 rounded-lg overflow-hidden border border-stone-200 shrink-0 bg-stone-100 shadow-xs">
                    <img
                      src={newArticlePhoto}
                      alt="Предпросмотр обложки"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[8px] font-bold px-1.5 py-0.5 rounded">
                      Обложка
                    </span>
                  </div>
                ) : (
                  <div className="w-32 h-20 rounded-lg border border-dashed border-stone-300 flex flex-col items-center justify-center text-stone-400 text-[10px] text-center p-2 shrink-0 bg-stone-50">
                    <ImageIcon className="w-5 h-5 mb-1 opacity-50" />
                    <span>Нет фото</span>
                  </div>
                )}
              </div>
            </div>

            {/* Snippet */}
            <div className="space-y-1.5">
              <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider">
                Краткое описание (Snippet / Лид)
              </label>
              <input
                type="text"
                placeholder="Краткое интригующее введение для списка новостей на 1-2 предложения..."
                value={newArticleSnippet}
                onChange={(e) => setNewArticleSnippet(e.target.value)}
                className="w-full bg-white border border-stone-200 rounded-lg text-neutral-900 px-3.5 py-2.5 text-xs font-medium focus:border-purple-500 outline-none transition-colors shadow-xs"
              />
            </div>

            {/* Main Content with Formatting Toolbar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-[10px] text-neutral-500 font-bold uppercase tracking-wider">
                  Основной текст публикации <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] text-purple-600 font-semibold">
                  💡 Поддерживает Markdown и вставку фотографий
                </span>
              </div>

              {/* Quick Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 p-2 bg-stone-100 rounded-lg border border-stone-200 text-neutral-700">
                <button
                  type="button"
                  onClick={() => {
                    const url = prompt('Введите URL фотографии (или путь /photo/...):');
                    if (url) {
                      const caption = prompt('Подпись к фото (необязательно):') || '';
                      const md = caption ? `\n\n![${caption}](${url})\n` : `\n\n![](${url})\n`;
                      setNewArticleContent((prev) => (prev ? prev + md : md));
                    }
                  }}
                  className="px-2.5 py-1 bg-white hover:bg-purple-50 hover:text-purple-700 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                  title="Вставить фото в текст статьи"
                >
                  <ImageIcon className="w-3 h-3 text-purple-600" />
                  <span>+ Вставить фото в текст</span>
                </button>

                <span className="h-4 w-px bg-stone-300 mx-1" />

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev ? prev + '\n\n## Заголовок раздела\n' : '## Заголовок раздела\n'
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Раздел H2"
                >
                  H2 Заголовок
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev ? prev + '\n\n### Подраздел\n' : '### Подраздел\n'
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Подраздел H3"
                >
                  H3 Подраздел
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev ? prev + ' **важный текст** ' : '**важный текст** '
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-black transition-colors cursor-pointer shadow-xs"
                  title="Жирный шрифт"
                >
                  Ж
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev
                        ? prev + '\n\n> Цитата эксперта или выдержка из нормативного акта...\n'
                        : '> Цитата эксперта...\n'
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Цитата"
                >
                  ❝ Цитата
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev
                        ? prev + '\n\n- Пункт первый\n- Пункт второй\n- Пункт третий\n'
                        : '- Пункт первый\n- Пункт второй\n'
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Маркированный список"
                >
                  • Список
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev
                        ? prev + '\n\n1. Шаг первый\n2. Шаг второй\n3. Шаг третий\n'
                        : '1. Шаг первый\n2. Шаг второй\n'
                    )
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Нумерованный список"
                >
                  1. Нумерация
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) =>
                      prev
                        ? prev +
                          '\n\n> **Совет юриста «АН Фаттория»:** Обязательно проверяйте архивные выписки из домовой книги до передачи задатка.\n'
                        : '> **Совет юриста «АН Фаттория»:** Текст...\n'
                    )
                  }
                  className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Плашка совета"
                >
                  💡 Совет эксперта
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setNewArticleContent((prev) => (prev ? prev + '\n\n---\n' : '\n---\n'))
                  }
                  className="px-2 py-1 bg-white hover:bg-stone-50 border border-stone-200 rounded text-[11px] font-bold transition-colors cursor-pointer shadow-xs"
                  title="Линия разделитель"
                >
                  — Разделитель
                </button>
              </div>

              <textarea
                placeholder="Развернутый текст статьи с полезными советами, примерами из практики и фотографиями..."
                value={newArticleContent}
                onChange={(e) => setNewArticleContent(e.target.value)}
                rows={12}
                className="w-full bg-white border border-stone-200 rounded-xl text-neutral-900 p-4 text-xs focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none resize-y font-sans leading-relaxed font-medium transition-all shadow-xs"
              />
            </div>
          </div>
        ) : (
          /* LIVE PREVIEW TAB */
          <div className="bg-white rounded-2xl p-6 sm:p-8 border border-stone-200 shadow-sm space-y-6">
            {newArticlePhoto && (
              <div className="relative rounded-2xl overflow-hidden max-h-[380px] w-full border border-stone-200 shadow-sm">
                <img
                  src={newArticlePhoto}
                  alt={newArticleTitle || 'Обложка статьи'}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4">
                  <span className="bg-black/70 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-white/20">
                    {newArticleCategory === 'legal'
                      ? 'Законодательство'
                      : newArticleCategory === 'tips'
                        ? 'Советы эксперта'
                        : 'Анализ рынка'}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-[11px] text-stone-400 font-mono">
                <span>{new Date().toLocaleDateString('ru-RU')}</span>
                <span>•</span>
                <span>АН «Фаттория»</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">
                {newArticleTitle || 'Заголовок статьи отобразится здесь'}
              </h2>
              {newArticleSnippet && (
                <p className="text-sm font-medium text-stone-600 italic border-l-2 border-amber-600 pl-3">
                  {newArticleSnippet}
                </p>
              )}
            </div>

            <div className="prose prose-stone max-w-none text-xs leading-relaxed text-stone-800 border-t border-stone-150 pt-6">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw]}
                components={{
                  img: ({ src, alt }) => (
                    <figure className="my-6 rounded-xl overflow-hidden border border-stone-200 shadow-sm bg-stone-50">
                      <img
                        src={src}
                        alt={alt || 'Иллюстрация'}
                        className="w-full h-auto max-h-[450px] object-cover"
                      />
                      {alt && (
                        <figcaption className="p-2.5 text-[11px] text-stone-500 italic bg-stone-50 border-t border-stone-200 text-center">
                          {alt}
                        </figcaption>
                      )}
                    </figure>
                  ),
                  h2: ({ children }) => (
                    <h3 className="text-lg font-bold text-stone-900 mt-6 mb-3 border-b pb-1 border-stone-200">
                      {children}
                    </h3>
                  ),
                  h3: ({ children }) => (
                    <h4 className="text-sm font-bold text-amber-900 mt-4 mb-2">{children}</h4>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote className="my-4 pl-4 pr-3 py-3 rounded-lg bg-amber-50/70 border-l-4 border-amber-600 text-stone-800 italic">
                      {children}
                    </blockquote>
                  ),
                  ul: ({ children }) => (
                    <ul className="my-3 space-y-1 pl-4 list-disc marker:text-amber-800">
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="my-3 space-y-1 pl-5 list-decimal marker:text-amber-800 font-semibold">
                      {children}
                    </ol>
                  ),
                  a: ({ children, href }) => {
                    const safe = isSafeHref(href) ? href : '#';
                    return (
                      <a
                        href={safe}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-700 underline hover:text-purple-900"
                      >
                        {children}
                      </a>
                    );
                  },
                }}
              >
                {sanitizeRichHtml(
                  newArticleContent ||
                    '*Текст статьи пока пуст. Переключитесь на вкладку «Редактор», чтобы наполнить статью содержанием.*'
                )}
              </ReactMarkdown>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-3 justify-end pt-2 border-t border-stone-200">
          {editingArticleId && (
            <button
              type="button"
              onClick={() => {
                setEditingArticleId(null);
                setNewArticleTitle('');
                setNewArticleSnippet('');
                setNewArticleContent('');
                setNewArticlePhoto('');
                setArticleEditorTab('edit');
              }}
              className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-neutral-800 text-[10px] font-black uppercase tracking-widest rounded-lg transition-colors cursor-pointer outline-none"
            >
              Отмена
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!newArticleTitle || !newArticleContent) {
                showCrmToast('Укажите заголовок и текст публикации', 'error');
                return;
              }

              if (editingArticleId) {
                const updated = articlesList.map((art) => {
                  if (art.id === editingArticleId) {
                    return {
                      ...art,
                      title: newArticleTitle,
                      snippet: newArticleSnippet,
                      content: newArticleContent,
                      category: newArticleCategory,
                      photo: newArticlePhoto.trim() || undefined,
                      image: newArticlePhoto.trim() || undefined,
                    };
                  }
                  return art;
                });
                setArticlesList(updated);
                showCrmToast(`Публикация «${newArticleTitle}» обновлена`, 'success');
                setEditingArticleId(null);
              } else {
                const slug = newArticleTitle
                  .toLowerCase()
                  .trim()
                  .replace(/[^\w\sа-яё-]/gi, '')
                  .replace(/\s+/g, '-');
                const newArt: Article = {
                  id: `art-${Date.now()}`,
                  slug: slug || `art-${Date.now()}`,
                  title: newArticleTitle,
                  snippet: newArticleSnippet,
                  content: newArticleContent,
                  category: newArticleCategory,
                  photo: newArticlePhoto.trim() || undefined,
                  image: newArticlePhoto.trim() || undefined,
                  date: new Date().toLocaleDateString('ru-RU'),
                };
                const updated = [newArt, ...articlesList];
                setArticlesList(updated);
                showCrmToast(`Публикация «${newArticleTitle}» создана и опубликована`, 'success');
              }

              setNewArticleTitle('');
              setNewArticleSnippet('');
              setNewArticleContent('');
              setNewArticlePhoto('');
              setArticleEditorTab('edit');
            }}
            className="px-7 py-3 bg-neutral-950 hover:bg-purple-600 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-md hover:shadow-lg"
          >
            {editingArticleId ? 'Сохранить изменения' : 'Опубликовать на сайте'}
          </button>
        </div>
      </div>

      {/* List of articles */}
      <div className="space-y-4 pt-8 border-t border-stone-200 text-xs">
        <div className="flex items-center justify-between">
          <h4 className="text-base font-black text-neutral-900 uppercase tracking-wider">
            Все статьи на сайте ({articlesList.length})
          </h4>
          <span className="text-[11px] text-stone-500 font-medium">
            Мгновенная синхронизация с сайтом и БД
          </span>
        </div>

        <div className="divide-y divide-stone-200 bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-xs">
          {articlesList.map((art) => (
            <div
              key={art.id}
              className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-5 hover:bg-stone-50/70 transition-colors"
            >
              <div className="flex items-start gap-4 flex-1">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 relative">
                  {art.photo || art.image ? (
                    <img
                      src={art.photo || art.image}
                      alt={art.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-stone-400 bg-stone-50">
                      <ImageIcon className="w-5 h-5 opacity-40" />
                      <span className="text-[8px] font-bold mt-0.5">Нет фото</span>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[8px] font-extrabold uppercase tracking-wider bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-200">
                      {art.category === 'legal'
                        ? 'Законодательство'
                        : art.category === 'tips'
                          ? 'Советы'
                          : 'Анализ рынка'}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-semibold font-mono">
                      {art.date}
                    </span>
                  </div>
                  <h5 className="font-extrabold text-sm text-neutral-950 leading-snug line-clamp-1">
                    {art.title}
                  </h5>
                  <p className="text-xs text-neutral-600 font-medium leading-relaxed line-clamp-2 max-w-3xl">
                    {art.snippet || art.content.slice(0, 140) + '...'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                <button
                  type="button"
                  onClick={() => {
                    setEditingArticleId(art.id);
                    setNewArticleTitle(art.title);
                    setNewArticleSnippet(art.snippet || '');
                    setNewArticleContent(art.content);
                    setNewArticleCategory((art.category as 'news' | 'tips' | 'legal') || 'news');
                    setNewArticlePhoto(art.photo || art.image || '');
                    setArticleEditorTab('edit');
                    window.scrollTo({ top: 300, behavior: 'smooth' });
                  }}
                  className="px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider bg-stone-100 hover:bg-purple-100 hover:text-purple-800 rounded-lg transition-colors cursor-pointer font-sans outline-none flex items-center gap-1.5"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Редактировать</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(`Вы действительно хотите навсегда удалить статью «${art.title}»?`)
                    ) {
                      const updated = articlesList.filter((a) => a.id !== art.id);
                      setArticlesList(updated);
                    }
                  }}
                  className="p-2 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded-lg transition-all cursor-pointer outline-none"
                  title="Удалить статью"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
