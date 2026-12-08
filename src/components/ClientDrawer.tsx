"use client";

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  Send,
  Plus,
  Briefcase,
  CheckCircle2,
  Clock,
  Building2,
  MessageSquare,
  User,
  ExternalLink,
  Flame,
  Calendar,
  FileCheck,
  Sparkles,
} from 'lucide-react';
import type { Agent, CRMTask, KufarChat, KufarMessage, Lead, Property } from '../types';
import {
  PIPELINE_COLUMNS,
  CanonicalLeadStage,
  normalizeLeadColumn,
  normalizePhoneDigits,
  formatWhatsAppPhone,
  getStageTitle,
} from '../lib/leadPipeline';
import { notifyError, notifyInfo, notifySuccess } from '../lib/toast';
import { isRealtorAgent } from '../lib/agentUtils';

export type DrawerFocusSection = 'overview' | 'tasks' | 'messenger' | 'properties';

interface ClientDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  agentsList: Agent[];
  tasksList?: CRMTask[];
  propertiesList?: Property[];
  loggedInAgent?: Agent | null;
  initialSection?: DrawerFocusSection;
  onUpdateLead: (updated: Lead) => void;
  onCreateTask?: (task: CRMTask) => void;
  onToggleTaskStatus?: (taskId: string) => void;
  onCreateDeal?: (lead: Lead) => void;
  onOpenKufarTab?: () => void;
}

export default function ClientDrawer({
  lead,
  onClose,
  agentsList,
  tasksList = [],
  propertiesList = [],
  loggedInAgent,
  initialSection = 'overview',
  onUpdateLead,
  onCreateTask,
  onToggleTaskStatus,
  onCreateDeal,
  onOpenKufarTab,
}: ClientDrawerProps) {
  const [activeSection, setActiveSection] = useState<DrawerFocusSection>(initialSection);
  const [notesDraft, setNotesDraft] = useState('');
  const [newLogText, setNewLogText] = useState('');

  // Quick Task Form state
  const [showTaskForm, setShowTaskForm] = useState(initialSection === 'tasks');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDeadline, setTaskDeadline] = useState(() => new Date().toISOString().split('T')[0]);
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('high');
  const [taskActionType, setTaskActionType] = useState<'call' | 'meeting' | 'docs'>('call');

  // Linked Kufar Chats + Messages
  const [chats, setChats] = useState<KufarChat[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<KufarMessage[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Quick Messenger draft (for WhatsApp / Telegram)
  const [messengerChannel, setMessengerChannel] = useState<'whatsapp' | 'telegram' | 'kufar'>('whatsapp');
  const [messengerText, setMessengerText] = useState('');

  // Linked Property selector
  const [selectedPropIdToLink, setSelectedPropIdToLink] = useState('');

  useEffect(() => {
    setActiveSection(initialSection);
    setShowTaskForm(initialSection === 'tasks');
  }, [initialSection, lead?.id]);

  useEffect(() => {
    if (!lead) return;
    setNotesDraft(lead.notes || '');
    setMessengerText(
      `Здравствуйте${lead.name && lead.name !== 'Не указано' ? `, ${lead.name}` : ''}! Агентство недвижимости «Фаттория» (${loggedInAgent?.name || 'специалист'}). Пишу по вашему запросу: ${lead.typeOrPrice || 'недвижимость'}.`
    );
  }, [lead, loggedInAgent?.name]);

  // Fetch Kufar chats when drawer opens to show real correspondence history
  useEffect(() => {
    if (!lead) return;
    let cancelled = false;
    setLoadingChats(true);
    fetch('/api/chats')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (cancelled) return;
        const list: KufarChat[] = Array.isArray(data?.chats)
          ? data.chats
          : Array.isArray(data)
            ? data
            : [];
        setChats(list);
      })
      .catch(() => {
        if (!cancelled) setChats([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingChats(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lead?.id]);

  const matchedChats = useMemo(() => {
    if (!lead) return [];
    const leadPhoneDigits = normalizePhoneDigits(lead.phone);
    const leadNameLower = (lead.name || '').trim().toLowerCase();
    return chats.filter((c) => {
      const chatDigits = normalizePhoneDigits(c.client_phone);
      const phoneMatch = leadPhoneDigits && chatDigits && leadPhoneDigits === chatDigits;
      const nameMatch =
        leadNameLower.length >= 3 &&
        c.client_name &&
        c.client_name.toLowerCase().includes(leadNameLower);
      return Boolean(phoneMatch || nameMatch);
    });
  }, [chats, lead]);

  useEffect(() => {
    if (matchedChats.length > 0) {
      setSelectedChatId(matchedChats[0].id);
      if (initialSection === 'messenger') {
        setMessengerChannel('kufar');
      }
    } else {
      setSelectedChatId(null);
      setChatMessages([]);
    }
  }, [matchedChats, initialSection]);

  useEffect(() => {
    if (!selectedChatId) {
      setChatMessages([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/chats/${encodeURIComponent(selectedChatId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.messages)) {
          setChatMessages(data.messages);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedChatId]);

  const clientTasks = useMemo(() => {
    if (!lead) return [];
    const phoneDigits = normalizePhoneDigits(lead.phone);
    const nameLower = (lead.name || '').trim().toLowerCase();
    return tasksList.filter((t) => {
      if (t.clientId && t.clientId === lead.id) return true;
      const tDigits = normalizePhoneDigits(t.clientPhone);
      if (phoneDigits && tDigits && phoneDigits === tDigits) return true;
      if (nameLower.length >= 3 && t.clientName && t.clientName.toLowerCase() === nameLower) return true;
      return false;
    });
  }, [tasksList, lead]);

  const linkedProperties = useMemo(() => {
    if (!lead) return [];
    const phoneDigits = normalizePhoneDigits(lead.phone);
    const reqText = `${lead.typeOrPrice || ''} ${lead.notes || ''}`.toLowerCase();
    return propertiesList.filter((p) => {
      const sellerDigits = normalizePhoneDigits(p.sellerPhone);
      if (phoneDigits && sellerDigits && phoneDigits === sellerDigits) return true;
      if (p.id && reqText.includes(p.id.toLowerCase())) return true;
      if (p.title && p.title.length > 6 && reqText.includes(p.title.toLowerCase())) return true;
      if (p.address && p.address.length > 6 && reqText.includes(p.address.toLowerCase())) return true;
      return false;
    });
  }, [propertiesList, lead]);

  if (!lead) return null;

  const currentColumn = normalizeLeadColumn(lead);
  const waPhone = formatWhatsAppPhone(lead.phone);
  const telHref = `tel:${String(lead.phone || '').replace(/[^\d+]/g, '')}`;
  const telegramHref = waPhone
    ? `https://t.me/+${waPhone}`
    : `https://t.me/share/url?url=${encodeURIComponent('https://fattoria.by')}&text=${encodeURIComponent(messengerText)}`;

  const handleStageChange = (target: CanonicalLeadStage) => {
    const statusMap: Record<CanonicalLeadStage, { stage: string; status: string }> = {
      new: { stage: 'new', status: 'new' },
      contacted: { stage: 'contacted', status: 'in_progress' },
      showing: { stage: 'showing', status: 'negotiation' },
      contract: { stage: 'contract', status: 'contract' },
      closed: { stage: 'closed', status: 'deal' },
      rejected: { stage: 'rejected', status: 'declined' },
    };
    const nextFields = statusMap[target];
    const stageTitle = getStageTitle(target);
    const historyEntry = {
      id: `hist-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: `Этап воронки изменён на «${stageTitle}»`,
      author: loggedInAgent?.name || 'Менеджер CRM',
    };
    onUpdateLead({
      ...lead,
      stage: nextFields.stage,
      status: nextFields.status,
      lastContactedAt: new Date().toISOString(),
      history: [historyEntry, ...(lead.history || [])],
    });
    notifySuccess(`Клиент «${lead.name}» переведён на этап: ${stageTitle}`);
  };

  const handleSaveNotes = () => {
    onUpdateLead({
      ...lead,
      notes: notesDraft,
    });
    notifySuccess('Заметки по клиенту сохранены');
  };

  const handleAddLog = () => {
    if (!newLogText.trim()) return;
    const entry = {
      id: `log-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: newLogText.trim(),
      author: loggedInAgent?.name || 'Менеджер CRM',
    };
    onUpdateLead({
      ...lead,
      lastContactedAt: new Date().toISOString(),
      history: [entry, ...(lead.history || [])],
    });
    setNewLogText('');
    notifySuccess('Событие добавлено в историю клиента');
  };

  const handleQuickCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) {
      notifyError('Введите название задачи');
      return;
    }
    const newTask: CRMTask = {
      id: `task-${Date.now()}`,
      title: taskTitle.trim(),
      description: `Клиент: ${lead.name} (${lead.phone}). Запрос: ${lead.typeOrPrice || '—'}`,
      deadline: taskDeadline || new Date().toISOString().split('T')[0],
      status: 'pending',
      priority: taskPriority,
      clientId: lead.id,
      clientName: lead.name,
      clientPhone: lead.phone,
      agentId: lead.assignedAgentId || loggedInAgent?.id || 'admin',
      assignedAgentName: lead.assignedAgentName || loggedInAgent?.name || 'Специалист',
      actionType: taskActionType,
      createdAt: new Date().toISOString().split('T')[0],
    };

    if (onCreateTask) {
      onCreateTask(newTask);
    }

    const histEntry = {
      id: `hist-task-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: `Поставлена задача: ${newTask.title} (срок ${newTask.deadline})`,
      author: loggedInAgent?.name || 'Менеджер CRM',
    };
    onUpdateLead({
      ...lead,
      nextContactDate: newTask.deadline,
      nextContactTask: newTask.title,
      history: [histEntry, ...(lead.history || [])],
    });

    setTaskTitle('');
    setShowTaskForm(false);
    setActiveSection('tasks');
    notifySuccess(`Задача «${newTask.title}» создана!`);
  };

  const handleCreateDealClick = () => {
    if (onCreateDeal) {
      onCreateDeal(lead);
      return;
    }
    const histEntry = {
      id: `hist-deal-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: 'Создана сделка в CRM — клиент переведён на этап «Договор»',
      author: loggedInAgent?.name || 'Менеджер CRM',
    };
    onUpdateLead({
      ...lead,
      stage: 'contract',
      status: 'contract',
      lastContactedAt: new Date().toISOString(),
      history: [histEntry, ...(lead.history || [])],
    });
    notifySuccess(`Сделка для клиента «${lead.name}» создана!`);
  };

  const handleSendMessengerAction = async () => {
    if (messengerChannel === 'kufar' && selectedChatId) {
      const textToSend = replyText.trim() || messengerText.trim();
      if (!textToSend) {
        notifyError('Введите текст сообщения');
        return;
      }
      setSendingReply(true);
      try {
        const res = await fetch(`/api/chats/${encodeURIComponent(selectedChatId)}/reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: textToSend, sender: 'agent' }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Не удалось отправить сообщение');
        if (data?.message) {
          setChatMessages((prev) => [...prev, data.message]);
        }
        setReplyText('');
        const histEntry = {
          id: `hist-kufar-${Date.now()}`,
          date: new Date().toLocaleString('ru-RU'),
          text: `Ответ в чат Kufar: «${textToSend.slice(0, 120)}»`,
          author: loggedInAgent?.name || 'Менеджер CRM',
        };
        onUpdateLead({
          ...lead,
          lastContactedAt: new Date().toISOString(),
          history: [histEntry, ...(lead.history || [])],
        });
        notifySuccess(
          data?.deliveredToKufar
            ? 'Сообщение отправлено клиенту на Kufar!'
            : 'Ответ сохранён в истории чата CRM'
        );
      } catch (err: any) {
        notifyError(err?.message || 'Ошибка отправки сообщения');
      } finally {
        setSendingReply(false);
      }
      return;
    }

    if (messengerChannel === 'whatsapp') {
      if (!waPhone) {
        notifyError('Некорректный номер телефона для WhatsApp');
        return;
      }
      window.open(
        `https://wa.me/${waPhone}?text=${encodeURIComponent(messengerText)}`,
        '_blank',
        'noopener,noreferrer'
      );
      const histEntry = {
        id: `hist-wa-${Date.now()}`,
        date: new Date().toLocaleString('ru-RU'),
        text: `Открыт диалог в WhatsApp с клиентом`,
        author: loggedInAgent?.name || 'Менеджер CRM',
      };
      onUpdateLead({
        ...lead,
        lastContactedAt: new Date().toISOString(),
        history: [histEntry, ...(lead.history || [])],
      });
      notifyInfo('Диалог WhatsApp открыт в новой вкладке');
      return;
    }

    if (messengerChannel === 'telegram') {
      const shareUrl = waPhone
        ? `https://t.me/+${waPhone}`
        : `https://t.me/share/url?url=${encodeURIComponent('https://fattoria.by')}&text=${encodeURIComponent(messengerText)}`;
      window.open(shareUrl, '_blank', 'noopener,noreferrer');
      const histEntry = {
        id: `hist-tg-${Date.now()}`,
        date: new Date().toLocaleString('ru-RU'),
        text: `Инициирована переписка в Telegram`,
        author: loggedInAgent?.name || 'Менеджер CRM',
      };
      onUpdateLead({
        ...lead,
        lastContactedAt: new Date().toISOString(),
        history: [histEntry, ...(lead.history || [])],
      });
      notifyInfo('Telegram открыт в новой вкладке');
    }
  };

  const handleLinkProperty = () => {
    if (!selectedPropIdToLink) return;
    const prop = propertiesList.find((p) => p.id === selectedPropIdToLink);
    if (!prop) return;
    const marker = `${prop.title} (${prop.id})`;
    const updatedNotes = notesDraft
      ? notesDraft.includes(prop.id)
        ? notesDraft
        : `${notesDraft}\n[Объект]: ${marker}`
      : `[Объект]: ${marker}`;
    setNotesDraft(updatedNotes);
    const histEntry = {
      id: `hist-prop-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: `Привязан объект: ${prop.title}`,
      author: loggedInAgent?.name || 'Менеджер CRM',
    };
    onUpdateLead({
      ...lead,
      notes: updatedNotes,
      history: [histEntry, ...(lead.history || [])],
    });
    setSelectedPropIdToLink('');
    notifySuccess(`Объект «${prop.title}» привязан к клиенту`);
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-xs flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Карточка клиента ${lead.name}`}
    >
      <div
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-stone-200 flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Dark AmoCRM-Style Header */}
        <div className="bg-neutral-950 text-white px-6 py-5 border-b border-stone-800 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shrink-0 shadow-lg">
                <User className="w-6 h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-extrabold text-white truncate">{lead.name || 'Клиент'}</h3>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLead({
                        ...lead,
                        priority: lead.priority === 'urgent' ? 'regular' : 'urgent',
                      })
                    }
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                      lead.priority === 'urgent'
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/10 text-stone-300 hover:bg-white/20'
                    }`}
                  >
                    {lead.priority === 'urgent' ? '🔥 Срочный' : 'Обычный'}
                  </button>
                </div>
                <p className="text-xs text-stone-400 font-mono mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>{lead.phone}</span>
                  <span>•</span>
                  <span className="text-purple-300 font-sans font-semibold">{lead.formName || 'CRM'}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть панель клиента"
              className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* One-Click Contact Buttons: Позвонить / WhatsApp / Telegram / Создать сделку */}
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={telHref}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <Phone className="w-3.5 h-3.5 text-purple-300" />
              <span>Позвонить</span>
            </a>

            <a
              href={waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(messengerText)}` : '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!waPhone) {
                  e.preventDefault();
                  notifyError('Телефон клиента не указан');
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>

            <button
              type="button"
              onClick={() => {
                setActiveSection('tasks');
                setShowTaskForm(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Задача</span>
            </button>

            <button
              type="button"
              onClick={handleCreateDealClick}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-400 hover:to-indigo-400 text-white text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer ml-auto"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Создать сделку</span>
            </button>
          </div>
        </div>

        {/* Stage Pipeline Selector Strip */}
        <div className="bg-stone-50 border-b border-stone-200 px-6 py-3 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-stone-500">
              Этап воронки
            </span>
            <button
              type="button"
              onClick={() => handleStageChange('rejected')}
              className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                currentColumn === 'rejected'
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
              }`}
            >
              Отказ
            </button>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {PIPELINE_COLUMNS.map((col) => {
              const active = currentColumn === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => handleStageChange(col.id)}
                  className={`py-2 px-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-tight border transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-neutral-900 text-white border-neutral-900 shadow-sm'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-purple-400'
                  }`}
                >
                  {col.title}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section Tabs inside Drawer */}
        <div className="bg-white border-b border-stone-200 px-6 flex gap-1 overflow-x-auto shrink-0">
          {[
            { id: 'overview' as const, label: 'Карточка и заметки' },
            { id: 'messenger' as const, label: `Переписка (${matchedChats.length})` },
            { id: 'tasks' as const, label: `Задачи (${clientTasks.length})` },
            { id: 'properties' as const, label: `Объекты (${linkedProperties.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-3.5 py-3 text-xs font-extrabold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                activeSection === tab.id
                  ? 'border-purple-600 text-purple-700'
                  : 'border-transparent text-stone-500 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-stone-50/40">
          {/* Quick Inline Task Creator (visible when + Задача clicked or in tasks tab) */}
          {showTaskForm && (
            <form
              onSubmit={handleQuickCreateTask}
              className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-amber-600" /> Новая задача по клиенту
                </h4>
                <button
                  type="button"
                  onClick={() => setShowTaskForm(false)}
                  className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  Скрыть
                </button>
              </div>
              <input
                type="text"
                placeholder="Например: Перезвонить и согласовать время показа"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                className="w-full bg-white border border-amber-200 rounded-xl px-3 py-2 text-xs text-neutral-900 font-semibold outline-none focus:border-purple-500"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="date"
                  value={taskDeadline}
                  onChange={(e) => setTaskDeadline(e.target.value)}
                  className="bg-white border border-amber-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-neutral-900 outline-none"
                />
                <select
                  value={taskActionType}
                  onChange={(e) => setTaskActionType(e.target.value as any)}
                  className="bg-white border border-amber-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-neutral-900 outline-none"
                >
                  <option value="call">📞 Звонок</option>
                  <option value="meeting">🤝 Показ / Встреча</option>
                  <option value="docs">📄 Документы</option>
                </select>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                  className="bg-white border border-amber-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-neutral-900 outline-none"
                >
                  <option value="high">Высокий</option>
                  <option value="medium">Средний</option>
                  <option value="low">Низкий</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 bg-neutral-900 hover:bg-purple-600 text-white text-xs font-extrabold rounded-xl transition-colors cursor-pointer"
                >
                  Сохранить задачу
                </button>
              </div>
            </form>
          )}

          {/* OVERVIEW SECTION */}
          {activeSection === 'overview' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-stone-400 block mb-1">
                      Запрос клиента
                    </span>
                    <p className="text-xs font-bold text-neutral-900 leading-relaxed">
                      {lead.typeOrPrice || 'Не указано'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-stone-400 block mb-1">
                      Ответственный риэлтер
                    </span>
                    <select
                      value={lead.assignedAgentId || ''}
                      onChange={(e) => {
                        const agent = agentsList.find((a) => a.id === e.target.value);
                        onUpdateLead({
                          ...lead,
                          assignedAgentId: agent?.id || undefined,
                          assignedAgentName: agent?.name || undefined,
                        });
                        notifySuccess(
                          agent ? `Назначен специалист: ${agent.name}` : 'Ответственный снят'
                        );
                      }}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5 text-xs font-bold text-neutral-900 outline-none cursor-pointer"
                    >
                      <option value="">Не назначен</option>
                      {agentsList.filter(isRealtorAgent).map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Editable Notes */}
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                    Заметки менеджера
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    Сохранить
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Детали разговора, пожелания, договорённости о показе..."
                  className="w-full bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-neutral-900 font-medium outline-none focus:border-purple-500 resize-none"
                />
              </div>

              {/* Quick History Timeline & Logger */}
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-purple-600" /> Хронология взаимодействий
                </h4>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLogText}
                    onChange={(e) => setNewLogText(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddLog()}
                    placeholder="Добавить звонок, встречу или комментарий..."
                    className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs text-neutral-900 outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddLog}
                    className="px-3.5 py-2 bg-neutral-900 hover:bg-purple-600 text-white text-xs font-extrabold rounded-xl transition-colors cursor-pointer"
                  >
                    Добавить
                  </button>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pt-1">
                  {(lead.history || []).length === 0 ? (
                    <p className="text-xs text-stone-400 italic">История контактов пока пуста</p>
                  ) : (
                    (lead.history || []).map((h) => (
                      <div key={h.id} className="p-3 bg-stone-50 border border-stone-100 rounded-xl space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-stone-500 font-bold">
                          <span className="font-mono">{h.date}</span>
                          <span>{h.author || 'CRM'}</span>
                        </div>
                        <p className="text-xs text-neutral-900 font-medium">{h.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MESSENGER & KUFAR / TELEGRAM CHAT HISTORY SECTION */}
          {activeSection === 'messenger' && (
            <div className="space-y-4">
              {/* Quick Compose / Channel Picker */}
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-stone-700">
                    Написать в мессенджер
                  </span>
                  <div className="flex gap-1.5">
                    {matchedChats.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMessengerChannel('kufar')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          messengerChannel === 'kufar'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-stone-50 text-stone-700 border-stone-200'
                        }`}
                      >
                        Kufar Чат
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMessengerChannel('whatsapp')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        messengerChannel === 'whatsapp'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-stone-50 text-stone-700 border-stone-200'
                      }`}
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessengerChannel('telegram')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                        messengerChannel === 'telegram'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-stone-50 text-stone-700 border-stone-200'
                      }`}
                    >
                      Telegram
                    </button>
                  </div>
                </div>

                {messengerChannel === 'kufar' && selectedChatId ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Введите ответ, который отправится клиенту в чат Kufar..."
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-neutral-900 outline-none focus:border-purple-500 resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={sendingReply}
                        onClick={handleSendMessengerAction}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{sendingReply ? 'Отправка...' : 'Отправить в Kufar'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={messengerText}
                      onChange={(e) => setMessengerText(e.target.value)}
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs text-neutral-900 outline-none focus:border-purple-500 resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSendMessengerAction}
                        className="px-4 py-2 bg-neutral-900 hover:bg-purple-600 text-white text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>
                          Открыть {messengerChannel === 'whatsapp' ? 'WhatsApp' : 'Telegram'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Linked Kufar Chats History */}
              <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-purple-600" /> История переписки (Kufar / Telegram)
                  </h4>
                  {onOpenKufarTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenKufarTab();
                      }}
                      className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer"
                    >
                      Все чаты Kufar →
                    </button>
                  )}
                </div>

                {loadingChats ? (
                  <p className="text-xs text-stone-400">Загрузка переписок...</p>
                ) : matchedChats.length === 0 ? (
                  <div className="p-4 bg-stone-50 rounded-xl border border-dashed border-stone-200 text-center space-y-1">
                    <p className="text-xs font-semibold text-stone-600">
                      Связанных диалогов Kufar по номеру/имени не найдено
                    </p>
                    <p className="text-[11px] text-stone-400">
                      Вы можете написать клиенту через WhatsApp или Telegram выше — действие сохранится в истории CRM.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {matchedChats.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {matchedChats.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setSelectedChatId(c.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              selectedChatId === c.id
                                ? 'bg-purple-600 text-white border-purple-600'
                                : 'bg-stone-50 text-stone-700 border-stone-200'
                            }`}
                          >
                            {c.ad_title || c.client_name}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 max-h-64 overflow-y-auto p-3 bg-stone-50 rounded-xl border border-stone-200">
                      {chatMessages.length === 0 ? (
                        <p className="text-xs text-stone-400 text-center py-4">Нет сообщений</p>
                      ) : (
                        chatMessages.map((msg) => {
                          const isClient = msg.sender === 'client';
                          return (
                            <div
                              key={msg.id}
                              className={`flex ${isClient ? 'justify-start' : 'justify-end'}`}
                            >
                              <div
                                className={`max-w-[82%] px-3 py-2 rounded-xl text-xs ${
                                  isClient
                                    ? 'bg-white border border-stone-200 text-neutral-900'
                                    : 'bg-purple-600 text-white'
                                }`}
                              >
                                <p className="leading-relaxed">{msg.text}</p>
                                <span
                                  className={`text-[9px] block mt-1 ${
                                    isClient ? 'text-stone-400' : 'text-purple-200'
                                  }`}
                                >
                                  {msg.created_at}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Telegram / Outreach log entries */}
                {(lead.history || []).some(
                  (h) =>
                    h.text.toLowerCase().includes('telegram') ||
                    h.text.toLowerCase().includes('whatsapp') ||
                    h.text.toLowerCase().includes('kufar') ||
                    h.text.toLowerCase().includes('sms')
                ) && (
                  <div className="pt-2 border-t border-stone-100 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase text-stone-400">
                      Журнал отправок в мессенджеры
                    </span>
                    {(lead.history || [])
                      .filter(
                        (h) =>
                          h.text.toLowerCase().includes('telegram') ||
                          h.text.toLowerCase().includes('whatsapp') ||
                          h.text.toLowerCase().includes('kufar') ||
                          h.text.toLowerCase().includes('sms')
                      )
                      .map((h) => (
                        <div key={h.id} className="text-[11px] bg-stone-50 px-3 py-2 rounded-lg border border-stone-100">
                          <span className="font-mono text-stone-400 mr-2">{h.date}</span>
                          <span className="text-neutral-800 font-medium">{h.text}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TASKS SECTION */}
          {activeSection === 'tasks' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-500" /> Задачи по клиенту
                </h4>
                <button
                  type="button"
                  onClick={() => setShowTaskForm(true)}
                  className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-[11px] font-black rounded-lg cursor-pointer"
                >
                  + Новая задача
                </button>
              </div>

              {clientTasks.length === 0 ? (
                <p className="text-xs text-stone-400 py-4 text-center">
                  Задач по этому клиенту пока нет. Нажмите «+ Задача» выше, чтобы поставить напоминание.
                </p>
              ) : (
                <div className="space-y-2">
                  {clientTasks.map((t) => (
                    <div
                      key={t.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                        t.status === 'completed'
                          ? 'bg-emerald-50/40 border-emerald-200 opacity-75'
                          : 'bg-stone-50 border-stone-200'
                      }`}
                    >
                      <div className="space-y-1">
                        <p
                          className={`text-xs font-bold ${
                            t.status === 'completed' ? 'line-through text-stone-500' : 'text-neutral-900'
                          }`}
                        >
                          {t.title}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-stone-500">
                          <span className="font-mono font-bold">Срок: {t.deadline}</span>
                          <span>•</span>
                          <span>{t.assignedAgentName || 'Специалист'}</span>
                        </div>
                      </div>
                      {onToggleTaskStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleTaskStatus(t.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer shrink-0 ${
                            t.status === 'completed'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-stone-300 text-stone-700 hover:border-emerald-500'
                          }`}
                        >
                          {t.status === 'completed' ? 'Выполнено ✓' : 'Завершить'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* LINKED PROPERTIES SECTION */}
          {activeSection === 'properties' && (
            <div className="bg-white rounded-2xl border border-stone-200 p-4 space-y-4 shadow-xs">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-purple-600" /> Привязанные объекты недвижимости
              </h4>

              {propertiesList.length > 0 && (
                <div className="flex gap-2">
                  <select
                    value={selectedPropIdToLink}
                    onChange={(e) => setSelectedPropIdToLink(e.target.value)}
                    className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-900 outline-none"
                  >
                    <option value="">Выбрать объект из базы для привязки...</option>
                    {propertiesList.slice(0, 60).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} — ${Number(p.priceUSD || 0).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleLinkProperty}
                    disabled={!selectedPropIdToLink}
                    className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white text-xs font-extrabold rounded-xl cursor-pointer shrink-0"
                  >
                    Привязать
                  </button>
                </div>
              )}

              {linkedProperties.length === 0 ? (
                <p className="text-xs text-stone-400 py-4 text-center">
                  К этому клиенту пока не привязано ни одного объекта. Выберите объект выше, чтобы закрепить его за заявкой.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {linkedProperties.map((prop) => (
                    <div
                      key={prop.id}
                      className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-neutral-900 truncate">{prop.title}</p>
                        <p className="text-[11px] text-stone-500 truncate">{prop.address || 'Минск'}</p>
                        <p className="text-[11px] font-mono font-bold text-purple-700 mt-0.5">
                          ${Number(prop.priceUSD || 0).toLocaleString()} • {prop.area} м²
                        </p>
                      </div>
                      <a
                        href={`/object/${prop.slug || prop.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-white border border-stone-200 hover:border-purple-400 rounded-lg text-[11px] font-bold text-neutral-900 flex items-center gap-1 shrink-0"
                      >
                        <span>Открыть</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
