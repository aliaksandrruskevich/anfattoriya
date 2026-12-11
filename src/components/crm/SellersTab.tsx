'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle,
  ClipboardList,
  Download,
  Filter,
  Layers,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { Agent, ColdSeller, Property, SellerStageComment } from '../../types';
import { isRealtorAgent } from '../../lib/agentUtils';
import SellerKanbanPipeline from '../SellerKanbanPipeline';
import { downloadCSV } from './csvExport';

interface SellersTabProps {
  sellersList: ColdSeller[];
  setSellersList: (list: ColdSeller[]) => void;
  agentsList: Agent[];
  loggedInAgent: Agent | null;
  nbrbRate: number;
  isAgentAdmin: boolean;
  canViewAllSellers: boolean;
  canAddSellers: boolean;
  canAssignSellerRealtor: boolean;
  canDeleteSeller: (seller: ColdSeller) => boolean;
  isSellerVisibleToUser: (seller: ColdSeller) => boolean;
  selectedAgentFilter: string;
  setSelectedAgentFilter: (val: string) => void;
  onPublishSellerProperty: (newProperty: Property, updatedSeller: ColdSeller) => void;
  onOpenPublishModal: (seller: ColdSeller) => void;
  onNotify: (msg: string) => void;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export function SellersTab({
  sellersList,
  setSellersList,
  agentsList,
  loggedInAgent,
  nbrbRate,
  isAgentAdmin,
  canViewAllSellers,
  canAddSellers,
  canAssignSellerRealtor,
  canDeleteSeller,
  isSellerVisibleToUser,
  selectedAgentFilter,
  setSelectedAgentFilter,
  onPublishSellerProperty,
  onOpenPublishModal,
  onNotify,
  showCrmToast,
}: SellersTabProps) {
  const [sellerPoolTab, setSellerPoolTab] = useState<'all' | 'unassigned' | 'assigned'>('all');
  const [sellerSearch, setSellerSearch] = useState('');
  const [sellerStatusFilter, setSellerStatusFilter] = useState<string>('all');
  const [sellerViewMode, setSellerViewMode] = useState<'kanban' | 'table'>('kanban');
  const [isAddingSeller, setIsAddingSeller] = useState(false);

  const [newSellerName, setNewSellerName] = useState('');
  const [newSellerPhone, setNewSellerPhone] = useState('+375 ');
  const [newSellerAddress, setNewSellerAddress] = useState('');
  const [newSellerType, setNewSellerType] = useState<
    'apartment' | 'house' | 'commercial' | 'plot'
  >('apartment');
  const [newSellerPrice, setNewSellerPrice] = useState('');
  const [newSellerStatus, setNewSellerStatus] = useState<ColdSeller['status']>('cold_call');
  const [newSellerAgent, setNewSellerAgent] = useState('');
  const [newSellerNotes, setNewSellerNotes] = useState('');
  const [newSellerNextDate, setNewSellerNextDate] = useState('');

  const persistSellers = (updated: ColdSeller[]) => {
    setSellersList(updated);
    try {
      localStorage.setItem('fp_cold_sellers', JSON.stringify(updated));
      localStorage.setItem('fp_sellers', JSON.stringify(updated));
    } catch {}
  };

  const handleAssignSellerAgent = (sellerId: string, agentName: string) => {
    if (!canAssignSellerRealtor) {
      showCrmToast(
        'Только Администратор или сотрудник Колл-центра может назначать или изменять риэлтера у продавца!',
        'error'
      );
      return;
    }
    const selectedAgentObj = agentsList.find((a) => a.name === agentName);
    const updated = sellersList.map((s) => {
      if (s.id === sellerId) {
        const isUnassigning = !agentName || agentName === 'unassigned' || agentName === '';
        const prevAgent = s.assignedAgentName || 'Общий пул';
        const comment: SellerStageComment = {
          id: `cmt-${Date.now()}`,
          date:
            new Date().toLocaleDateString('ru-RU') +
            ' ' +
            new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
          stage: s.kanbanStage || 'primary_contact',
          text: isUnassigning
            ? `Снято закрепление за риэлтером (${prevAgent}). Объект возвращен в общий пул.`
            : `Назначен ответственный риэлтер: ${selectedAgentObj?.name} (было: ${prevAgent})`,
          author: loggedInAgent?.name || 'Администратор',
        };
        return {
          ...s,
          assignedAgentId: isUnassigning ? '' : selectedAgentObj?.id || '',
          assignedAgentName: isUnassigning ? '' : selectedAgentObj?.name || '',
          commentsHistory: [comment, ...(s.commentsHistory || [])],
        };
      }
      return s;
    });

    persistSellers(updated);

    if (agentName && agentName !== 'unassigned') {
      onNotify(`🔔 Назначение сохранено! Уведомление отправлено риэлтеру ${agentName} в Telegram!`);
    }
  };

  const handleDeleteSeller = (sellerId: string) => {
    const target = sellersList.find((s) => s.id === sellerId);
    if (!target) return;
    if (!canDeleteSeller(target)) {
      showCrmToast('У вас нет прав на удаление этого продавца!', 'error');
      return;
    }
    if (!window.confirm(`Удалить продавца ${target.name} из базы?`)) return;

    const updated = sellersList.filter((s) => s.id !== sellerId);
    persistSellers(updated);
  };

  const handleExportSellersCSV = () => {
    const sellersToExport = sellersList.filter((s) => isSellerVisibleToUser(s));
    if (sellersToExport.length === 0) {
      showCrmToast('Нет продавцов для экспорта', 'error');
      return;
    }

    const headers = [
      'ID',
      'Дата добавления',
      'ФИО Продавца',
      'Телефон',
      'Адрес объекта',
      'Тип недвижимости',
      'Цена (USD)',
      'Цена (BYN)',
      'Этап воронки',
      'Статус',
      'Ответственный риэлтер',
      'Оператор колл-центра',
      'Договор',
      'Заметки',
    ];

    const rows = sellersToExport.map((s) => [
      s.id,
      s.dateAdded,
      s.name,
      s.phone,
      s.address,
      s.propertyType,
      String(s.askingPriceUSD || Math.round((s.askingPriceBYN || 0) / 3.27)),
      String(s.askingPriceBYN || 0),
      s.kanbanStage || 'primary_contact',
      s.status,
      s.assignedAgentName || 'Общий пул',
      s.callOperatorName || '',
      s.contractNumber || '',
      s.notes || '',
    ]);

    const filename = `sellers_fattoria_${new Date().toISOString().slice(0, 10)}.csv`;
    downloadCSV(filename, headers, rows);
    showCrmToast(`Экспортировано ${sellersToExport.length} продавцов в файл ${filename}`, 'success');
  };

  const filteredSellersForView = sellersList.filter((seller) => {
    if (!isSellerVisibleToUser(seller)) return false;

    if (canViewAllSellers && selectedAgentFilter === 'all') {
      const isUnassigned = !seller.assignedAgentId && !seller.assignedAgentName;
      if (sellerPoolTab === 'unassigned' && !isUnassigned) return false;
      if (sellerPoolTab === 'assigned' && isUnassigned) return false;
    }

    if (sellerStatusFilter !== 'all' && seller.status !== sellerStatusFilter) return false;

    if (sellerSearch.trim()) {
      const q = sellerSearch.toLowerCase();
      return (
        seller.name.toLowerCase().includes(q) ||
        seller.phone.toLowerCase().includes(q) ||
        seller.address.toLowerCase().includes(q) ||
        seller.notes.toLowerCase().includes(q) ||
        Boolean(seller.assignedAgentName && seller.assignedAgentName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-8 animate-fade-in text-xs font-sans">
      {/* CRM Database Isolation Switcher Banner */}
      <div className="bg-neutral-900 text-white p-5 rounded-2xl border border-neutral-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-xl">
            <Phone className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black uppercase text-emerald-400 tracking-wider">
              📞 Отдельная база продавцов (Холодные звонки & Доработка)
            </h4>
            <p className="text-xs text-neutral-400 mt-0.5 font-medium">
              Учет всех продавцов, привлеченных из холодных обзвонов, парсинга Kufar/Realt и работы
              колл-центра.
            </p>
          </div>
        </div>

        {isAgentAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-[10px] font-black uppercase text-neutral-400 tracking-wider">
              База сотрудника:
            </label>
            <select
              value={selectedAgentFilter}
              onChange={(e) => setSelectedAgentFilter(e.target.value)}
              className="bg-neutral-950 border border-neutral-700 text-white font-bold rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none cursor-pointer"
            >
              <option value="all">🌐 Все сотрудники (Сводная)</option>
              {agentsList.map((ag) => (
                <option key={ag.id} value={ag.name}>
                  👤 {ag.name} ({ag.role || 'Сотрудник'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Stats Badges Dashboard for Cold Sellers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-stone-200 rounded-2xl p-4.5 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-center text-stone-500">
            <span className="text-[10px] font-black uppercase tracking-wider">Всего в базе</span>
            <Phone className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-black font-mono text-neutral-900">
              {sellersList.length}
            </span>
            <span className="text-[10px] font-bold text-stone-500">продавцов</span>
          </div>
        </div>

        <div className="bg-white border border-purple-200 rounded-2xl p-4.5 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-center text-purple-600">
            <span className="text-[10px] font-black uppercase tracking-wider">
              Назначена встреча
            </span>
            <Calendar className="w-4 h-4 text-purple-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-black font-mono text-purple-600">
              {sellersList.filter((s) => s.status === 'meeting_scheduled').length}
            </span>
            <span className="text-[10px] font-bold text-purple-700">выезды</span>
          </div>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4.5 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-center text-emerald-600">
            <span className="text-[10px] font-black uppercase tracking-wider">
              Подписан договор
            </span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-black font-mono text-emerald-600">
              {sellersList.filter((s) => s.status === 'contract_signed').length}
            </span>
            <span className="text-[10px] font-bold text-emerald-700">эксклюзивы</span>
          </div>
        </div>

        <div className="bg-white border border-indigo-200 rounded-2xl p-4.5 shadow-xs flex flex-col justify-between">
          <div className="flex justify-between items-center text-indigo-600">
            <span className="text-[10px] font-black uppercase tracking-wider">В проработке</span>
            <RefreshCw className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-black font-mono text-indigo-600">
              {
                sellersList.filter(
                  (s) =>
                    s.status === 'cold_call' ||
                    s.status === 'interested' ||
                    s.status === 'callback'
                ).length
              }
            </span>
            <span className="text-[10px] font-bold text-indigo-700">контакты</span>
          </div>
        </div>
      </div>

      {/* Actions & Filters Bar */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 shadow-sm space-y-4">
        {canViewAllSellers && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-150 pb-3">
            <span className="text-[10px] uppercase font-black text-stone-500 mr-1 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-purple-600" /> Пул продавцов:
            </span>
            <button
              type="button"
              onClick={() => setSellerPoolTab('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                sellerPoolTab === 'all'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              🌐 Все продавцы ({sellersList.filter((s) => isSellerVisibleToUser(s)).length})
            </button>
            <button
              type="button"
              onClick={() => setSellerPoolTab('unassigned')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                sellerPoolTab === 'unassigned'
                  ? 'bg-amber-500 text-neutral-950 shadow-xs font-black'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <span>📥 Общий пул (Неназначенные)</span>
              <span className="bg-amber-950/20 px-1.5 py-0.5 rounded-full font-mono text-[10px]">
                {sellersList.filter((s) => !s.assignedAgentId && !s.assignedAgentName).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSellerPoolTab('assigned')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                sellerPoolTab === 'assigned'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              <span>👤 Закрепленные за риэлтерами</span>
              <span className="bg-stone-200 text-stone-800 px-1.5 py-0.5 rounded-full font-mono text-[10px]">
                {sellersList.filter((s) => Boolean(s.assignedAgentId || s.assignedAgentName)).length}
              </span>
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-4">
          <div className="flex-1 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Поиск по имени, телефону, адресу, заметкам..."
                value={sellerSearch}
                onChange={(e) => setSellerSearch(e.target.value)}
                className="w-full bg-stone-50 border border-stone-250 rounded-xl pl-10 pr-4 py-2.5 text-xs focus:bg-white focus:border-purple-500 outline-none font-medium"
              />
            </div>

            <select
              value={sellerStatusFilter}
              onChange={(e) => setSellerStatusFilter(e.target.value)}
              className="bg-stone-50 border border-stone-250 rounded-xl px-3 py-2.5 text-xs font-bold text-stone-700 focus:bg-white focus:border-purple-500 outline-none cursor-pointer"
            >
              <option value="all">⚡ Все статусы</option>
              <option value="cold_call">📞 Холодный звонок</option>
              <option value="interested">💡 Заинтересован</option>
              <option value="meeting_scheduled">🤝 Встреча назначена</option>
              <option value="contract_signed">📜 Договор подписан</option>
              <option value="callback">⏳ Перезвонить</option>
              <option value="rejected">❌ Отказ</option>
            </select>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200">
              <button
                type="button"
                onClick={() => setSellerViewMode('kanban')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  sellerViewMode === 'kanban'
                    ? 'bg-white text-neutral-950 shadow-xs font-black'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-purple-500" />
                <span>Воронка Kanban</span>
              </button>
              <button
                type="button"
                onClick={() => setSellerViewMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  sellerViewMode === 'table'
                    ? 'bg-white text-neutral-950 shadow-xs font-black'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5 text-indigo-500" />
                <span>Таблица</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportSellersCSV}
              className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl flex items-center gap-2 cursor-pointer transition-all shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Экспорт CSV</span>
            </button>

            {canAddSellers && (
              <button
                type="button"
                onClick={() => setIsAddingSeller(!isAddingSeller)}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl flex items-center gap-2 cursor-pointer transition-all shadow-md shadow-emerald-600/20 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isAddingSeller ? 'Свернуть форму' : '+ Новый продавец (Холодный звонок)'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* New Cold Seller Form Accordion */}
        {canAddSellers && isAddingSeller && (
          <div className="pt-4 border-t border-stone-200 space-y-4 animate-fade-in bg-stone-50/60 p-5 rounded-xl">
            <h4 className="text-xs font-black uppercase text-neutral-800 tracking-wider flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" />
              Внесение продавца с холодного звонка
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  ФИО / Имя продавца *
                </label>
                <input
                  type="text"
                  placeholder="Напр. Николай Васильевич"
                  value={newSellerName}
                  onChange={(e) => setNewSellerName(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Телефон *
                </label>
                <input
                  type="text"
                  placeholder="+375 (29) 000-00-00"
                  value={newSellerPhone}
                  onChange={(e) => setNewSellerPhone(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Адрес объекта *
                </label>
                <input
                  type="text"
                  placeholder="г. Минск, пр-т Победителей, 89"
                  value={newSellerAddress}
                  onChange={(e) => setNewSellerAddress(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Тип недвижимости
                </label>
                <select
                  value={newSellerType}
                  onChange={(e) =>
                    setNewSellerType(
                      e.target.value as 'apartment' | 'house' | 'commercial' | 'plot'
                    )
                  }
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="apartment">🏢 Квартира</option>
                  <option value="house">🏡 Дом / Коттедж</option>
                  <option value="commercial">🏬 Коммерция</option>
                  <option value="plot">🌲 Участок</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Запрашиваемая цена ($ USD)
                </label>
                <input
                  type="number"
                  placeholder="Напр. 115000"
                  value={newSellerPrice}
                  onChange={(e) => setNewSellerPrice(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Назначить риэлтера (не обязательно сразу)
                </label>
                <select
                  value={newSellerAgent}
                  onChange={(e) => setNewSellerAgent(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="">📥 Без назначения — в общий пул (Колл-центр)</option>
                  {agentsList.filter(isRealtorAgent).map((a) => (
                    <option key={a.id} value={a.name}>
                      👤 {a.name} ({a.role || 'Риэлтер'})
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-stone-400 mt-1 block">
                  Продавца можно оставить в общем пуле и назначить риэлтера позже после доработки
                  деталей.
                </span>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Статус звонка
                </label>
                <select
                  value={newSellerStatus}
                  onChange={(e) => setNewSellerStatus(e.target.value as ColdSeller['status'])}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="cold_call">📞 Холодный звонок</option>
                  <option value="interested">💡 Заинтересован</option>
                  <option value="meeting_scheduled">🤝 Встреча назначена</option>
                  <option value="contract_signed">📜 Договор подписан</option>
                  <option value="callback">⏳ Перезвонить</option>
                  <option value="rejected">❌ Отказ</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Дата следующего контакта
                </label>
                <input
                  type="date"
                  value={newSellerNextDate}
                  onChange={(e) => setNewSellerNextDate(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[10px] uppercase font-black text-stone-600 mb-1">
                  Заметки разговора / Описание объекта
                </label>
                <textarea
                  rows={2}
                  placeholder="Детали разговора с продавцом, причины продажи, готовность к торгу..."
                  value={newSellerNotes}
                  onChange={(e) => setNewSellerNotes(e.target.value)}
                  className="w-full bg-white border border-stone-300 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsAddingSeller(false)}
                className="px-4 py-2 bg-stone-200 text-stone-700 font-bold rounded-xl hover:bg-stone-300 cursor-pointer"
              >
                Отмена
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!newSellerName.trim() || !newSellerPhone.trim()) {
                    showCrmToast('Заполните имя и телефон продавца!', 'error');
                    return;
                  }

                  const assignedAg = newSellerAgent
                    ? agentsList.find((a) => a.name === newSellerAgent)
                    : null;
                  const newSeller: ColdSeller = {
                    id: `seller-${Date.now()}`,
                    name: newSellerName.trim(),
                    phone: newSellerPhone.trim(),
                    address: newSellerAddress.trim() || 'г. Минск',
                    propertyType: newSellerType,
                    askingPriceBYN: Math.round(
                      (Number(newSellerPrice) || 100000) * (nbrbRate || 3.27)
                    ),
                    askingPriceUSD: Number(newSellerPrice) || 100000,
                    status: newSellerStatus,
                    assignedAgentName: assignedAg ? assignedAg.name : '',
                    assignedAgentId: assignedAg ? assignedAg.id : '',
                    callOperatorName: loggedInAgent?.name || 'Колл-центр',
                    notes: newSellerNotes.trim() || 'Внесен через CRM',
                    dateAdded: new Date().toLocaleDateString('ru-RU'),
                    nextContactDate: newSellerNextDate || undefined,
                  };

                  const updatedSellers = [newSeller, ...sellersList];
                  persistSellers(updatedSellers);
                  setIsAddingSeller(false);
                  setNewSellerName('');
                  setNewSellerPhone('+375 ');
                  setNewSellerAddress('');
                  setNewSellerPrice('');
                  setNewSellerNotes('');
                  setNewSellerAgent('');
                  showCrmToast(
                    `Продавец ${newSeller.name} добавлен (${newSeller.assignedAgentName || 'общий пул'})`,
                    'success'
                  );
                }}
                className="px-5 py-2 bg-emerald-600 text-white font-extrabold rounded-xl hover:bg-emerald-700 cursor-pointer shadow-md shadow-emerald-600/20"
              >
                Сохранить продавца
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Filtered Sellers view */}
      {sellerViewMode === 'kanban' ? (
        <SellerKanbanPipeline
          sellersList={filteredSellersForView}
          agentsList={agentsList}
          onUpdateSellers={(updated) => {
            const updatedIds = new Set(updated.map((u) => u.id));
            const merged = sellersList.map((s) =>
              updatedIds.has(s.id) ? updated.find((u) => u.id === s.id)! : s
            );
            persistSellers(merged);
          }}
          onPublishSellerProperty={onPublishSellerProperty}
          loggedInAgent={loggedInAgent}
          canAssignAgent={canAssignSellerRealtor}
          onAssignAgent={handleAssignSellerAgent}
          canDeleteSeller={canDeleteSeller}
          onDeleteSeller={handleDeleteSeller}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          {filteredSellersForView.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Phone className="w-12 h-12 text-stone-300 mx-auto" />
              <h4 className="text-sm font-extrabold text-stone-700">Продавцы не найдены</h4>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                {sellerPoolTab === 'unassigned'
                  ? 'В общем пуле сейчас нет свободных продавцов. Все продавцы распределены по специалистам.'
                  : 'В этой категории пока нет продавцов. ' +
                    (canAddSellers ? 'Нажмите «+ Новый продавец», чтобы внести контакт.' : '')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl">
              <table className="w-full text-left border-collapse min-w-[950px]">
                <thead>
                  <tr className="bg-stone-100/80 text-[10px] font-black uppercase tracking-wider text-stone-600 border-b border-stone-200">
                    <th className="p-4 w-[22%]">Продавец & Контакт</th>
                    <th className="p-4 w-[20%]">Адрес & Тип</th>
                    <th className="p-4 w-[12%]">Цена продавца</th>
                    <th className="p-4 w-[16%]">Статус звонка</th>
                    <th className="p-4 w-[15%]">Ответственный</th>
                    <th className="p-4 w-[15%]">Заметки / История</th>
                    <th className="p-4 text-right w-[10%]">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {filteredSellersForView.map((seller) => {
                    const statusColors: Record<string, string> = {
                      cold_call: 'bg-stone-100 text-stone-700 border-stone-300',
                      interested: 'bg-blue-50 text-blue-700 border-blue-200',
                      meeting_scheduled: 'bg-purple-50 text-purple-800 border-purple-300 font-extrabold',
                      contract_signed: 'bg-emerald-100 text-emerald-900 border-emerald-300 font-extrabold',
                      callback: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      rejected: 'bg-rose-50 text-rose-700 border-rose-200',
                    };

                    return (
                      <tr key={seller.id} className="hover:bg-stone-50/80 transition-all">
                        <td className="p-4 align-top">
                          <div className="font-extrabold text-neutral-900 text-xs">
                            {seller.name}
                          </div>
                          <a
                            href={`tel:${seller.phone.replace(/[^\d+]/g, '')}`}
                            className="inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700 font-mono font-bold text-[11px] mt-1"
                          >
                            <Phone className="w-3 h-3" />
                            {seller.phone}
                          </a>
                          <div className="text-[10px] text-stone-400 mt-1">
                            Добавлен: {seller.dateAdded}
                          </div>
                        </td>

                        <td className="p-4 align-top max-w-[200px]">
                          <div className="font-bold text-stone-800 line-clamp-2">
                            {seller.address}
                          </div>
                          <div className="inline-block mt-1 text-[10px] font-black uppercase text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                            {seller.propertyType === 'apartment'
                              ? '🏢 Квартира'
                              : seller.propertyType === 'house'
                                ? '🏡 Дом / Коттедж'
                                : seller.propertyType === 'commercial'
                                  ? '🏬 Коммерция'
                                  : '🌲 Участок'}
                          </div>
                        </td>

                        <td className="p-4 align-top">
                          <div className="font-black text-xs font-mono text-neutral-900">
                            $
                            {(
                              seller.askingPriceUSD ??
                              Math.round((seller.askingPriceBYN || 0) / 3.27)
                            ).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-stone-500 font-mono">
                            ~{(seller.askingPriceBYN || 0).toLocaleString()} BYN
                          </div>
                        </td>

                        <td className="p-4 align-top">
                          <select
                            value={seller.status}
                            onChange={(e) => {
                              const newStatus = e.target.value as ColdSeller['status'];
                              const updated = sellersList.map((s) =>
                                s.id === seller.id ? { ...s, status: newStatus } : s
                              );
                              persistSellers(updated);
                            }}
                            className={`px-2.5 py-1 text-[10px] font-black uppercase rounded-lg border outline-none cursor-pointer ${
                              statusColors[seller.status] || 'bg-stone-100'
                            }`}
                          >
                            <option value="cold_call">📞 Холодный звонок</option>
                            <option value="interested">💡 Заинтересован</option>
                            <option value="meeting_scheduled">🤝 Встреча назначена</option>
                            <option value="contract_signed">📜 Договор подписан</option>
                            <option value="callback">⏳ Перезвонить</option>
                            <option value="rejected">❌ Отказ</option>
                          </select>

                          {seller.nextContactDate && (
                            <div className="text-[10px] text-purple-700 font-bold mt-1 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {seller.nextContactDate}
                            </div>
                          )}
                        </td>

                        <td className="p-4 align-top">
                          {canAssignSellerRealtor ? (
                            <div>
                              <select
                                value={seller.assignedAgentName || ''}
                                onChange={(e) => handleAssignSellerAgent(seller.id, e.target.value)}
                                className="bg-stone-50 border border-stone-250 text-stone-800 text-[11px] font-bold rounded-lg px-2 py-1 outline-none cursor-pointer w-full"
                              >
                                <option value="">📥 Без назначения (В общий пул)</option>
                                {agentsList.filter(isRealtorAgent).map((a) => (
                                  <option key={a.id} value={a.name}>
                                    👤 {a.name}
                                  </option>
                                ))}
                              </select>
                              {seller.callOperatorName && (
                                <div className="text-[9px] text-stone-400 mt-1">
                                  Оператор: {seller.callOperatorName}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="px-2 py-1 bg-purple-50 text-purple-700 font-bold text-[10px] rounded-lg border border-purple-200 block text-center">
                                {seller.assignedAgentName || 'Закреплен за вами'}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="p-4 align-top max-w-[240px]">
                          <p className="text-[11px] text-stone-600 italic bg-stone-50 p-2 rounded-lg border border-stone-200">
                            &quot;{seller.notes}&quot;
                          </p>

                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <a
                              href={`https://wa.me/${seller.phone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
                                `Здравствуйте, ${seller.name}! Меня зовут ${
                                  loggedInAgent?.name || 'эксперт АН Фаттория'
                                }. Я ваш персональный специалист по недвижимости. Когда вам удобно обсудить вопросы по продаже вашего объекта (${seller.address})?`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded border border-emerald-300"
                            >
                              WhatsApp
                            </a>
                            <a
                              href={`https://t.me/share/url?url=https://fattoriaminsk&text=${encodeURIComponent(
                                `Здравствуйте, ${seller.name}! Меня зовут ${
                                  loggedInAgent?.name || 'эксперт АН Фаттория'
                                }. Я ваш персональный специалист по недвижимости. Когда вам удобно обсудить вопросы по продаже вашего объекта (${seller.address})?`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2 py-0.5 bg-sky-50 hover:bg-sky-100 text-sky-800 font-extrabold text-[10px] rounded border border-sky-300"
                            >
                              Telegram
                            </a>
                          </div>
                        </td>

                        <td className="p-4 align-top text-right space-y-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenPublishModal(seller)}
                            className="w-full px-2.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-neutral-950 font-black text-[10px] uppercase rounded-lg flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs"
                            title="Создать объект на сайте и опубликовать в каталоге"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-neutral-950" />
                            <span>
                              {seller.publishedPropertyId ? 'Обновить на сайте' : '🔥 Опубликовать'}
                            </span>
                          </button>

                          {canDeleteSeller(seller) && (
                            <button
                              type="button"
                              onClick={() => handleDeleteSeller(seller.id)}
                              className="px-2 py-1 text-rose-600 hover:bg-rose-50 text-[10px] font-bold rounded cursor-pointer w-full text-center block"
                            >
                              Удалить
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
