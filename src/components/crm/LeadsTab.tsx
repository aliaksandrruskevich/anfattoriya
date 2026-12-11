'use client';

import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle,
  ClipboardList,
  Database,
  Download,
  Edit3,
  Filter,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash,
  TrendingUp,
} from 'lucide-react';
import type { Agent, CRMTask, Lead, Property } from '../../types';
import {
  PIPELINE_COLUMNS,
  type CanonicalLeadStage,
  columnToStatusAndStage,
  getStageTitle,
  normalizeLeadColumn,
} from '../../lib/leadPipeline';
import type { DrawerFocusSection } from '../ClientDrawer';
import LeadKanbanBoard from '../LeadKanbanBoard';
import LeadTaskList from '../LeadTaskList';
import { CrmPagination } from './CrmPagination';
import { downloadCSV } from './csvExport';

interface LeadsTabProps {
  leads: Lead[];
  saveLeadsToStore: (leads: Lead[]) => void;
  handleClearLeads: () => void;
  agentsList: Agent[];
  tasksList: CRMTask[];
  saveTasks: (tasks: CRMTask[]) => void;
  propertiesList: Property[];
  loggedInAgent: Agent | null;
  isAgentAdmin: boolean;
  isAgentCallCenter: boolean;
  selectedAgentFilter: string;
  setSelectedAgentFilter: (val: string) => void;
  isRecordInAgentDb: (record: {
    assignedAgentName?: string;
    assignedAgentId?: string;
    agentName?: string;
    registeredBy?: string;
  }) => boolean;
  openLeadDrawer: (leadId: string, section?: DrawerFocusSection) => void;
  onCreateTaskFromDrawer: (newTask: CRMTask) => void;
  onToggleTaskFromDrawer: (taskId: string) => void;
  onCreateDealFromLead: (lead: Lead) => void;
  onScheduleMeeting: (lead: Lead) => void;
  onOpenSmsModal: (payload: { phone: string; clientName: string; objectInfo: string }) => void;
  onOpenKufarTab: () => void;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
  externalSearchQuery?: string;
  onExternalSearchApplied?: () => void;
}

export function LeadsTab({
  leads,
  saveLeadsToStore,
  handleClearLeads,
  agentsList,
  tasksList,
  saveTasks,
  propertiesList,
  loggedInAgent,
  isAgentAdmin,
  isAgentCallCenter,
  selectedAgentFilter,
  setSelectedAgentFilter,
  isRecordInAgentDb,
  openLeadDrawer,
  onCreateTaskFromDrawer,
  onToggleTaskFromDrawer,
  onCreateDealFromLead,
  onScheduleMeeting,
  onOpenSmsModal,
  onOpenKufarTab,
  showCrmToast,
  externalSearchQuery,
  onExternalSearchApplied,
}: LeadsTabProps) {
  const [leadsSearch, setLeadsSearch] = useState('');
  const [leadsStatusFilter, setLeadsStatusFilter] = useState<string>('all');
  const [leadsViewMode, setLeadsViewMode] = useState<'list' | 'kanban'>('list');
  const [leadsPage, setLeadsPage] = useState(1);

  useEffect(() => {
    if (externalSearchQuery) {
      setLeadsSearch(externalSearchQuery);
      setLeadsPage(1);
      onExternalSearchApplied?.();
    }
  }, [externalSearchQuery, onExternalSearchApplied]);
  const [aiLeadText, setAiLeadText] = useState('');

  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadType, setNewLeadType] = useState('Продажа жилья (15 дней тест-драйв)');
  const [newLeadSource, setNewLeadSource] = useState('Ручной ввод сотрудником');

  const [editedLeadId, setEditedLeadId] = useState<string | null>(null);
  const [editLeadName, setEditLeadName] = useState('');
  const [editLeadPhone, setEditLeadPhone] = useState('');
  const [editLeadType, setEditLeadType] = useState('');

  const [newHistoryText, setNewHistoryText] = useState<{ [leadId: string]: string }>({});
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);

  const handleExportLeadsCSV = () => {
    const isFiltered = leadsSearch.trim() || leadsStatusFilter !== 'all';
    const leadsToExport = isFiltered
      ? leads.filter((lead) => {
          const s = lead.status || 'new';
          if (leadsStatusFilter !== 'all' && s !== leadsStatusFilter) return false;
          if (leadsSearch.trim()) {
            const q = leadsSearch.toLowerCase();
            return (
              lead.name.toLowerCase().includes(q) ||
              lead.phone.includes(q) ||
              lead.typeOrPrice.toLowerCase().includes(q) ||
              lead.formName.toLowerCase().includes(q) ||
              Boolean(lead.notes && lead.notes.toLowerCase().includes(q))
            );
          }
          return true;
        })
      : leads;

    if (leadsToExport.length === 0) {
      showCrmToast('Нет лидов для экспорта', 'error');
      return;
    }

    const headers = [
      'ID',
      'Дата',
      'Имя Клиента',
      'Телефон',
      'Тип запроса / Бюджет',
      'Источник',
      'Статус',
      'Заметки риэлтора',
    ];

    const statusLabels: Record<string, string> = {
      new: 'Новый',
      in_progress: 'В работе',
      negotiation: 'Переговоры',
      deal: 'Сделка',
      declined: 'Отказ',
    };

    const rows = leadsToExport.map((lead) => [
      lead.id,
      lead.date,
      lead.name,
      lead.phone,
      lead.typeOrPrice,
      lead.formName,
      statusLabels[lead.status || 'new'] || lead.status || 'Новый',
      lead.notes || '',
    ]);

    const filename = `leads_export_${isFiltered ? 'filtered_' : ''}${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    downloadCSV(filename, headers, rows);
    showCrmToast(`Экспортировано ${leadsToExport.length} лидов в файл ${filename}`, 'success');
  };

  const filteredLeads = leads.filter((lead) => {
    if (!isRecordInAgentDb(lead)) return false;

    const col = normalizeLeadColumn(lead);
    if (
      leadsStatusFilter !== 'all' &&
      col !== leadsStatusFilter &&
      (lead.status || 'new') !== leadsStatusFilter
    ) {
      return false;
    }

    if (leadsSearch.trim()) {
      const q = leadsSearch.toLowerCase();
      const matchesName = lead.name.toLowerCase().includes(q);
      const matchesPhone = lead.phone.includes(q);
      const matchesType = lead.typeOrPrice.toLowerCase().includes(q);
      const matchesNotes = lead.notes && lead.notes.toLowerCase().includes(q);
      const matchesSource = lead.formName.toLowerCase().includes(q);
      return matchesName || matchesPhone || matchesType || matchesNotes || matchesSource;
    }
    return true;
  });

  const leadsPerPage = 5;
  const totalLeadsPages = Math.ceil(filteredLeads.length / leadsPerPage) || 1;
  const leadsPageClamped = Math.min(leadsPage, totalLeadsPages);
  const paginatedLeads = filteredLeads.slice(
    (leadsPageClamped - 1) * leadsPerPage,
    leadsPageClamped * leadsPerPage
  );

  return (
    <div className="space-y-8 animate-fade-in font-sans text-xs">
      {/* CRM Database Isolation Switcher Banner */}
      <div className="bg-neutral-900 text-white p-4.5 rounded-2xl border border-neutral-800 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-purple-500/20 text-purple-400 rounded-xl">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase text-purple-400 tracking-wider">
              {isAgentAdmin
                ? 'Администрирование CRM: Сводные и личные базы'
                : `Персональная CRM-база: ${loggedInAgent?.name}`}
            </h4>
            <p className="text-[11px] text-neutral-400 mt-0.5 font-medium">
              {isAgentAdmin
                ? 'Выберите сотрудника для просмотра его персональной базы заявок или оставьте «Все базы» для сводного аудита.'
                : 'Вам доступны обращения, закрепленные за вашим профилем или назначенные вашим руководителем.'}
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

      {/* Stats Badges Dashboard for CRM */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 text-white shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-wider">
              Всего заявок
            </span>
            <Database className="w-4 h-4 text-purple-500" />
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black font-mono">{leads.length}</span>
            <span className="text-[10px] text-neutral-400 block mt-0.5">накопительным итогом</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">
              В обработке
            </span>
            <TrendingUp className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-indigo-600 font-mono">
              {
                leads.filter((l) =>
                  ['new', 'contacted', 'showing', 'contract'].includes(normalizeLeadColumn(l))
                ).length
              }
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">требуют внимания</span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">
              Успешные сделки
            </span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-emerald-600 font-mono">
              {leads.filter((l) => normalizeLeadColumn(l) === 'closed').length}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">
              Конверсия:{' '}
              {Math.round(
                (leads.filter((l) => normalizeLeadColumn(l) === 'closed').length /
                  (leads.length || 1)) *
                  100
              )}
              %
            </span>
          </div>
        </div>

        <div className="bg-white border border-stone-200 rounded-xl p-4 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">
              Отказы
            </span>
            <Trash className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-rose-600 font-mono">
              {leads.filter((l) => normalizeLeadColumn(l) === 'rejected').length}
            </span>
            <span className="text-[10px] text-stone-500 block mt-0.5">закрытые отказы</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-stone-200 p-4 rounded-xl shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Поиск по имени, телефону или тексту запроса..."
              value={leadsSearch}
              onChange={(e) => setLeadsSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-stone-50 text-neutral-900 border border-stone-200 rounded-lg text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all font-medium"
            />
          </div>

          <div className="flex bg-stone-100 p-1 rounded-lg border border-stone-200 shrink-0">
            <button
              type="button"
              onClick={() => setLeadsViewMode('list')}
              className={`px-3 py-1.5 rounded-md font-extrabold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                leadsViewMode === 'list'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              📋 Список
            </button>
            <button
              type="button"
              onClick={() => setLeadsViewMode('kanban')}
              className={`px-3 py-1.5 rounded-md font-extrabold text-[10px] uppercase tracking-wider transition-all cursor-pointer ${
                leadsViewMode === 'kanban'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              📊 Канбан-доска
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 w-full lg:w-auto">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Этап:
              </span>
              {[
                { id: 'all', label: 'Все' },
                ...PIPELINE_COLUMNS.map((c) => ({ id: c.id, label: c.title })),
                { id: 'rejected', label: 'Отказ' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLeadsStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    leadsStatusFilter === f.id
                      ? 'bg-neutral-900 text-white shadow-sm'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportLeadsCSV}
              className="px-3.5 py-1.5 bg-purple-500 hover:bg-purple-600 text-neutral-950 font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center gap-1.5 shadow-sm outline-none cursor-pointer border border-purple-400/20"
              title="Экспортировать лиды в CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Экспорт в CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI Lead Import & Manual Lead Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-indigo-50/40 border border-indigo-200/60 rounded-xl p-5 space-y-4">
          <h4 className="text-xs font-black text-indigo-700 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> ИИ-Парсинг Входящего сообщения
          </h4>
          <p className="text-[10px] text-indigo-600 font-bold leading-relaxed">
            Вставьте текст сообщения из Viber/Telegram/SMS. ИИ автоматически создаст карточку лида
            и определит срочность.
          </p>
          <textarea
            value={aiLeadText}
            onChange={(e) => setAiLeadText(e.target.value)}
            placeholder="Пример: Здравствуйте! Хочу срочно продать квартиру на Городецкой. Готовы на торг. Цена 90000. Петр, +37529..."
            className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-indigo-500/20 outline-none font-medium h-24 resize-none"
          />
          <button
            type="button"
            onClick={async () => {
              if (!aiLeadText.trim()) return;

              try {
                const res = await fetch('/api/recognize-property', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ text: aiLeadText }),
                });
                const data = await res.json();

                if (data.id) {
                  const newLead: Lead = {
                    id: `lead-ai-${Date.now()}`,
                    name: 'Клиент (ИИ)',
                    phone: aiLeadText.match(/\+?\d{10,13}/)?.[0] || '+375XXXXXXXXX',
                    typeOrPrice: `${data.type === 'apartment' ? 'Квартира' : 'Дом/Участок'}: ${data.title} ($${data.priceUSD})`,
                    formName: 'ИИ-Парсинг Сообщений',
                    date: new Date().toLocaleString('ru-RU'),
                    status: 'new',
                    notes: `[AI РАСПОЗНАВАНИЕ]\nАдрес: ${data.address}\nОсобенности: ${data.features.join(', ')}`,
                    priority: data.priority,
                    history: [
                      {
                        id: `hist-${Date.now()}`,
                        date: new Date().toLocaleString('ru-RU'),
                        text: `Лид автоматически создан и классифицирован ИИ как ${data.priority === 'urgent' ? 'СРОЧНЫЙ' : 'Обычный'}.`,
                        author: loggedInAgent?.name || 'Система',
                      },
                    ],
                  };

                  const updated = [newLead, ...leads];
                  saveLeadsToStore(updated);
                  setAiLeadText('');
                  showCrmToast(
                    `Лид добавлен (${data.priority === 'urgent' ? 'СРОЧНО' : 'Обычный'})`,
                    'success'
                  );
                }
              } catch {
                showCrmToast(
                  'Ошибка ИИ-распознавания. Проверьте соединение или введите данные вручную.',
                  'error'
                );
              }
            }}
            className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-widest rounded-lg transition-all shadow-md cursor-pointer"
          >
            Распознать и добавить
          </button>
        </div>

        <div className="bg-stone-50 border border-stone-200/60 rounded-xl p-5 space-y-4">
          <h4 className="text-xs font-black text-purple-600 uppercase tracking-wider flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Внести нового лида вручную
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="text-[10px] text-stone-500 font-bold uppercase">Имя Клиента</label>
              <input
                type="text"
                placeholder="Петр Васильевич"
                value={newLeadName}
                onChange={(e) => setNewLeadName(e.target.value)}
                className="w-full bg-white border border-stone-250 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-purple-500/20 outline-none font-semibold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-stone-500 font-bold uppercase">
                Телефон Минск/РБ
              </label>
              <input
                type="text"
                placeholder="+375 (__) ___-__-__"
                value={newLeadPhone}
                onChange={(e) => setNewLeadPhone(e.target.value)}
                className="w-full bg-white border border-stone-250 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-purple-500/20 outline-none font-mono font-bold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-stone-500 font-bold uppercase">
                Запрос / Тип / Бюджет
              </label>
              <input
                type="text"
                placeholder="Купит 2-к до $70к, Немига"
                value={newLeadType}
                onChange={(e) => setNewLeadType(e.target.value)}
                className="w-full bg-white border border-stone-250 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-purple-500/20 outline-none font-semibold"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] text-stone-500 font-bold uppercase">
                Канал поступления
              </label>
              <select
                value={newLeadSource}
                onChange={(e) => setNewLeadSource(e.target.value)}
                className="w-full bg-white border border-stone-250 rounded-lg px-2 py-2 text-xs focus:ring-2 focus:ring-purple-500/20 outline-none font-semibold cursor-pointer"
              >
                <option value="Ручной ввод сотрудником">Ручной ввод сотрудником</option>
                <option value="Прямой импорт из Realt.by">Прямой импорт из Realt.by</option>
                <option value="Заявка с сайта (Тест-драйв)">Заявка с сайта (Тест-драйв)</option>
                <option value="Звонок на горячую линию">Звонок на горячую линию</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (!newLeadPhone) {
                  showCrmToast('Укажите контактный номер телефона клиента!', 'error');
                  return;
                }
                const newLead: Lead = {
                  id: `lead-${Date.now()}`,
                  name: newLeadName || 'Новый клиент',
                  phone: newLeadPhone,
                  typeOrPrice: newLeadType || 'Продажа жилья (15 дней тест-драйв)',
                  formName: newLeadSource,
                  date: new Date().toLocaleString('ru-RU'),
                  status: 'new',
                  stage: 'new',
                  notes: '',
                  priority: 'regular',
                  history: [],
                };
                const updated = [newLead, ...leads];
                saveLeadsToStore(updated);
                setNewLeadName('');
                setNewLeadPhone('');
                setNewLeadType('Продажа жилья (15 дней тест-драйв)');
                showCrmToast('Заявка успешно внесена в базу CRM', 'success');
              }}
              className="px-5 py-2 bg-neutral-900 hover:bg-purple-500 hover:text-black font-extrabold text-xs text-white uppercase tracking-wider rounded-lg transition-all cursor-pointer"
            >
              Зарегистрировать вручную
            </button>
          </div>
        </div>
      </div>

      {/* Leads Main Container */}
      <div className="space-y-4">
        <div className="flex justify-between items-center text-xs">
          <h3 className="text-xs font-black uppercase text-neutral-400 tracking-widest">
            Результаты фильтрации заявок
          </h3>
          {leads.length > 0 && (
            <button
              type="button"
              onClick={handleClearLeads}
              className="text-[10px] uppercase tracking-wider text-rose-600 hover:text-rose-800 transition-colors font-black cursor-pointer"
            >
              Очистить базу
            </button>
          )}
        </div>

        {filteredLeads.length === 0 ? (
          <div className="text-center py-16 text-stone-400 text-xs font-medium border border-dashed border-stone-250 rounded-xl bg-transparent">
            Ни одной заявки не найдено по выбранным фильтрам или поисковому запросу.
          </div>
        ) : leadsViewMode === 'kanban' ? (
          <LeadKanbanBoard
            leads={filteredLeads}
            agentsList={agentsList}
            onUpdateLeads={(updatedVisible) => {
              const updatedMap = new Map(updatedVisible.map((l) => [l.id, l]));
              const merged = leads.map((l) => updatedMap.get(l.id) || l);
              saveLeadsToStore(merged);
            }}
            loggedInAgent={loggedInAgent}
            tasksList={tasksList}
            propertiesList={propertiesList}
            onCreateTask={onCreateTaskFromDrawer}
            onToggleTaskStatus={onToggleTaskFromDrawer}
            onCreateDeal={onCreateDealFromLead}
            onOpenKufarTab={onOpenKufarTab}
          />
        ) : (
          <div className="space-y-4 font-sans text-xs">
            <div className="grid grid-cols-1 gap-4">
              {paginatedLeads.map((lead) => {
                const isBeingEdited = editedLeadId === lead.id;
                const leadColumn = normalizeLeadColumn(lead);
                const isTodayOrPast =
                  lead.nextContactDate &&
                  new Date(lead.nextContactDate) <= new Date(new Date().setHours(23, 59, 59, 999));

                return (
                  <div
                    key={lead.id}
                    onClick={() => !isBeingEdited && openLeadDrawer(lead.id, 'overview')}
                    className="bg-white border border-stone-200 rounded-xl p-5 shadow-sm space-y-4 hover:border-purple-500/60 hover:shadow-md transition-all relative text-left cursor-pointer"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isBeingEdited ? (
                            <input
                              type="text"
                              value={editLeadName}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditLeadName(e.target.value)}
                              className="bg-stone-50 text-xs border border-stone-300 text-neutral-900 rounded-md px-2 py-1 outline-none font-bold focus:ring-1 focus:ring-purple-500"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <h4 className="font-extrabold text-sm text-neutral-950 hover:text-purple-700 transition-colors">
                                {lead.name}
                              </h4>
                              {lead.priority === 'urgent' && (
                                <span className="text-[9px] bg-rose-600 text-white font-black px-2 py-0.5 rounded animate-pulse">
                                  🔥 СРОЧНО
                                </span>
                              )}
                            </div>
                          )}

                          <span className="text-[9px] bg-stone-100 text-stone-500 font-bold px-2 py-0.5 rounded uppercase">
                            {lead.formName}
                          </span>

                          {lead.nextContactDate && isTodayOrPast && (
                            <span className="text-[8px] bg-rose-100 text-rose-800 font-black px-2 py-0.5 rounded-full uppercase animate-pulse border border-rose-200">
                              🔥 Срочный контакт!
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-stone-500 flex-wrap">
                          <Calendar className="w-3.5 h-3.5 text-stone-400" />
                          <span className="font-medium">Зарегистрирован: {lead.date}</span>
                          <span className="text-stone-300">•</span>
                          <Phone className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                          {isBeingEdited ? (
                            <input
                              type="text"
                              value={editLeadPhone}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setEditLeadPhone(e.target.value)}
                              className="bg-stone-50 text-xs border border-stone-300 text-purple-700 font-mono rounded px-2 py-1 outline-none font-bold"
                            />
                          ) : (
                            <span className="font-bold text-purple-700 font-mono">
                              {lead.phone}
                            </span>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-2 self-start sm:self-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => openLeadDrawer(lead.id, 'tasks')}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center gap-1 border border-amber-200 cursor-pointer"
                          title="Поставить задачу клиенту"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Задача</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onCreateDealFromLead(lead)}
                          className="px-2.5 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center gap-1 border border-purple-200 cursor-pointer"
                          title="Создать сделку"
                        >
                          <Briefcase className="w-3 h-3" />
                          <span>+ Сделка</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openLeadDrawer(lead.id, 'messenger')}
                          className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center gap-1 border border-sky-200 cursor-pointer"
                          title="Написать в мессенджер"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>Мессенджер</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onScheduleMeeting(lead)}
                          className="px-2.5 py-1.5 bg-stone-100 hover:bg-purple-100 text-stone-600 hover:text-purple-700 font-black uppercase text-[10px] tracking-wider rounded-lg transition-all flex items-center gap-1 border border-stone-200 cursor-pointer"
                          title="Запланировать встречу в Календаре"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>Встреча</span>
                        </button>

                        {isAgentCallCenter && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenSmsModal({
                                phone: lead.phone,
                                clientName: lead.name,
                                objectInfo: lead.typeOrPrice,
                              })
                            }
                            className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all border border-emerald-200/50 cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3" /> SMS
                          </button>
                        )}

                        <select
                          value={leadColumn}
                          onChange={(e) => {
                            const targetCol = e.target.value as CanonicalLeadStage;
                            const { stage, status } = columnToStatusAndStage(targetCol);
                            const title = getStageTitle(targetCol);
                            const updated = leads.map((l) =>
                              l.id === lead.id
                                ? {
                                    ...l,
                                    stage,
                                    status,
                                    lastContactedAt: new Date().toISOString(),
                                    history: [
                                      {
                                        id: `hist-${Date.now()}`,
                                        date: new Date().toLocaleString('ru-RU'),
                                        text: `Этап изменён на «${title}»`,
                                        author: loggedInAgent?.name || 'CRM',
                                      },
                                      ...(l.history || []),
                                    ],
                                  }
                                : l
                            );
                            saveLeadsToStore(updated);
                            showCrmToast(`Этап клиента «${lead.name}»: ${title}`, 'success');
                          }}
                          className={`text-xs font-bold rounded-lg px-2.5 py-1.5 border outline-none cursor-pointer transition-all ${
                            leadColumn === 'new'
                              ? 'bg-purple-100 text-purple-800 border-purple-200'
                              : leadColumn === 'contacted'
                                ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                : leadColumn === 'showing'
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : leadColumn === 'contract'
                                    ? 'bg-sky-100 text-sky-800 border-sky-200'
                                    : leadColumn === 'closed'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                      : 'bg-rose-100 text-rose-800 border-rose-200'
                          }`}
                        >
                          {PIPELINE_COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                          <option value="rejected">Отказ</option>
                        </select>

                        <div className="flex items-center gap-1.5 pl-2 border-l border-stone-200">
                          {isBeingEdited ? (
                            <button
                              type="button"
                              onClick={() => {
                                const updated = leads.map((l) =>
                                  l.id === lead.id
                                    ? {
                                        ...l,
                                        name: editLeadName,
                                        phone: editLeadPhone,
                                        typeOrPrice: editLeadType,
                                      }
                                    : l
                                );
                                saveLeadsToStore(updated);
                                setEditedLeadId(null);
                              }}
                              className="text-[11px] font-black text-emerald-600 hover:text-emerald-800 px-2 py-1 cursor-pointer"
                            >
                              ОК
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditedLeadId(lead.id);
                                setEditLeadName(lead.name);
                                setEditLeadPhone(lead.phone);
                                setEditLeadType(lead.typeOrPrice);
                              }}
                              className="text-stone-500 hover:text-indigo-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                              title="Редактировать"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Удалить лид ${lead.name}?`)) {
                                const updated = leads.filter((l) => l.id !== lead.id);
                                saveLeadsToStore(updated);
                              }
                            }}
                            className="text-stone-500 hover:text-rose-600 p-1.5 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                            title="Удалить"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div
                      className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-stone-150"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase tracking-wider text-stone-400 font-bold">
                          Запрос / Тип сделки / Бюджет
                        </span>
                        {isBeingEdited ? (
                          <input
                            type="text"
                            value={editLeadType}
                            onChange={(e) => setEditLeadType(e.target.value)}
                            className="bg-stone-50 text-xs border border-stone-300 text-neutral-900 rounded-md px-2 py-1 outline-none w-full focus:ring-1 focus:ring-purple-500"
                          />
                        ) : (
                          <p className="text-xs font-semibold text-neutral-800">
                            {lead.typeOrPrice}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <span className="text-[9px] uppercase tracking-wider text-stone-400 font-bold flex items-center gap-1">
                          <ClipboardList className="w-3 h-3 text-indigo-500" /> Внутренние заметки
                          риэлтера (сохраняются автоматически)
                        </span>
                        <textarea
                          placeholder="Добавьте детали звонка, статус торга, удобное время для показов..."
                          value={lead.notes || ''}
                          onChange={(e) => {
                            const text = e.target.value;
                            const updated = leads.map((l) =>
                              l.id === lead.id ? { ...l, notes: text } : l
                            );
                            saveLeadsToStore(updated);
                          }}
                          rows={2}
                          className="w-full bg-stone-50 hover:bg-stone-100/50 focus:bg-white text-xs border border-stone-200 focus:border-indigo-500 rounded-lg p-2 outline-none font-sans leading-normal font-medium transition-all resize-none"
                        />
                      </div>
                    </div>

                    <LeadTaskList
                      lead={lead}
                      leads={leads}
                      tasksList={tasksList}
                      saveTasks={saveTasks}
                      saveLeadsToStore={saveLeadsToStore}
                      agentId={loggedInAgent?.id || 'admin'}
                    />

                    <div
                      className="space-y-2 mt-3 pt-3 border-t border-stone-150"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLeadId(expandedLeadId === lead.id ? null : lead.id)
                        }
                        className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        {expandedLeadId === lead.id
                          ? 'Скрыть историю контактов'
                          : `Показать историю взаимодействия (${lead.history?.length || 0})`}
                      </button>

                      {expandedLeadId === lead.id && (
                        <div className="bg-stone-50 border border-stone-200/60 rounded-xl p-3.5 space-y-3 font-sans mt-2 animate-fade-in text-xs">
                          <h5 className="font-bold text-neutral-900 text-xs">
                            Журнал звонков и показов клиента
                          </h5>

                          {!lead.history || lead.history.length === 0 ? (
                            <p className="text-[11px] text-stone-400 italic">
                              История звонков и встреч по этому лиду пока пуста. Запишите первый
                              контакт ниже.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-40 overflow-y-auto pr-1 border-l-2 border-stone-200 pl-3">
                              {lead.history.map((h) => (
                                <div key={h.id} className="text-left space-y-0.5">
                                  <div className="flex items-center justify-between text-[10px] text-stone-500 flex-wrap">
                                    <span className="font-mono font-bold text-neutral-900">
                                      {h.date}
                                    </span>
                                    <span className="bg-stone-200 text-stone-700 px-1.5 py-0.5 rounded font-bold scale-90">
                                      {h.author || 'Риэлтер'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] font-semibold text-neutral-800 leading-normal bg-white p-1.5 rounded border border-stone-150">
                                    {h.text}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex gap-2 items-center border-t border-stone-200/60 pt-2.5">
                            <input
                              type="text"
                              placeholder="Запишите итоги звонка или детали встречи..."
                              value={newHistoryText[lead.id] || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNewHistoryText((prev) => ({ ...prev, [lead.id]: val }));
                              }}
                              className="flex-1 bg-white border border-stone-300 text-xs text-neutral-900 rounded-lg px-2.5 py-1.5 outline-none font-medium focus:ring-1 focus:ring-indigo-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const txt = newHistoryText[lead.id];
                                if (!txt || !txt.trim()) return;
                                const newEntry = {
                                  id: `log-${Date.now()}`,
                                  date: new Date().toLocaleString('ru-RU'),
                                  text: txt.trim(),
                                  author: loggedInAgent ? loggedInAgent.name : 'Гордович Кирилл',
                                };
                                const updatedHistory = [newEntry, ...(lead.history || [])];
                                const updatedLeads = leads.map((l) =>
                                  l.id === lead.id ? { ...l, history: updatedHistory } : l
                                );
                                saveLeadsToStore(updatedLeads);
                                setNewHistoryText((prev) => ({ ...prev, [lead.id]: '' }));
                              }}
                              className="bg-neutral-950 hover:bg-indigo-600 text-white font-extrabold text-[10px] uppercase px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                            >
                              Добавить
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <CrmPagination
              currentPage={leadsPageClamped}
              totalPages={totalLeadsPages}
              onPageChange={setLeadsPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
