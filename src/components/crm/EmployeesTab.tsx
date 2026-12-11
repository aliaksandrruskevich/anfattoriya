'use client';

import React, { useState } from 'react';
import {
  Users, RotateCcw, Plus, Search, X, UserPlus, UserCheck, Briefcase,
  Award, Upload, Link, Lock, Check, Edit3, UserMinus, Shield, Trash
} from 'lucide-react';
import type { Agent } from '@/types';
import { AgentBrandAvatar } from '@/components/AgentBrandAvatar';
import { CrmPagination } from './CrmPagination';

interface EmployeesTabProps {
  agentsList: Agent[];
  setAgentsList: (list: Agent[]) => void;
  loggedInAgent: Agent | null;
  setLoggedInAgent: (agent: Agent | null) => void;
  showCrmToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  onOpenEditAgent: (agent: Agent) => void;
  onToggleDismissAgent: (agent: Agent) => void;
  onDeleteAgentPermanently: (agent: Agent) => void;
  onResetStaffToRealEmployees: () => void;
}

function getYearsWord(y: number) {
  if (y % 10 === 1 && y % 100 !== 11) return 'год';
  if ([2, 3, 4].includes(y % 10) && ![12, 13, 14].includes(y % 100)) return 'года';
  return 'лет';
}

function getMonthsWord(m: number) {
  if (m % 10 === 1 && m % 100 !== 11) return 'месяц';
  if ([2, 3, 4].includes(m % 10) && ![12, 13, 14].includes(m % 100)) return 'месяца';
  return 'месяцев';
}

export function EmployeesTab({
  agentsList,
  setAgentsList,
  loggedInAgent,
  setLoggedInAgent,
  showCrmToast,
  onOpenEditAgent,
  onToggleDismissAgent,
  onDeleteAgentPermanently,
  onResetStaffToRealEmployees,
}: EmployeesTabProps) {
  const [newEmpId, setNewEmpId] = useState<string>(() => `emp-${Date.now()}`);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpRole, setNewEmpRole] = useState('Оператор колл-центра');
  const [newEmpExpYears, setNewEmpExpYears] = useState('3');
  const [newEmpExpMonths, setNewEmpExpMonths] = useState('6');
  const [newEmpPhone, setNewEmpPhone] = useState('');
  const [newEmpSpec, setNewEmpSpec] = useState<'sale' | 'rent' | 'assessment' | 'houses' | 'all'>('sale');
  const [newEmpDeals, setNewEmpDeals] = useState<number>(12);
  const [newEmpEmail, setNewEmpEmail] = useState('');
  const [newEmpPassword, setNewEmpPassword] = useState('');
  const [newEmpPhotoUrl, setNewEmpPhotoUrl] = useState('');
  const [newEmpPhotoFile, setNewEmpPhotoFile] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoPreviewBust, setPhotoPreviewBust] = useState(0);
  const [newEmpAchievements, setNewEmpAchievements] = useState('');
  const [newEmpDescription, setNewEmpDescription] = useState('');
  const [newEmpManager, setNewEmpManager] = useState('');
  const [newEmpTelegram, setNewEmpTelegram] = useState('');

  const [staffSearch, setStaffSearch] = useState('');
  const [staffStatusFilter, setStaffStatusFilter] = useState<'all' | 'active' | 'dismissed'>('all');
  const [isStaffFormExpanded, setIsStaffFormExpanded] = useState(false);
  const [employeesPage, setEmployeesPage] = useState(1);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('agentId', newEmpId);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        showCrmToast(data?.error || 'Не удалось загрузить фотографию', 'error');
        return;
      }

      setNewEmpPhotoFile(data.url);
      setNewEmpPhotoUrl(data.url);
      setPhotoPreviewBust(Date.now());
      showCrmToast('Фотография загружена на сервер', 'success');
    } catch (err: any) {
      showCrmToast('Ошибка загрузки фото: ' + (err?.message || 'сеть недоступна'), 'error');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const passLengthOk = newEmpPassword.length >= 4;
  const isPasswordValid = passLengthOk;

  const activeStaff = agentsList.filter((a) => !a.isDismissed && a.status !== 'dismissed');
  const dismissedStaff = agentsList.filter((a) => a.isDismissed || a.status === 'dismissed');

  const filteredAgents = agentsList.filter((agent) => {
    const isDismissed = agent.isDismissed || agent.status === 'dismissed';
    if (staffStatusFilter === 'active' && isDismissed) return false;
    if (staffStatusFilter === 'dismissed' && !isDismissed) return false;

    if (staffSearch.trim()) {
      const q = staffSearch.toLowerCase().trim();
      const matchName = (agent.name || '').toLowerCase().includes(q);
      const matchRole = (agent.role || '').toLowerCase().includes(q);
      const matchPhone = (agent.phone || '').toLowerCase().includes(q);
      const matchEmail = (agent.email || '').toLowerCase().includes(q);
      return matchName || matchRole || matchPhone || matchEmail;
    }
    return true;
  });

  const handleCreateEmployee = () => {
    const nameParts = newEmpName.trim().split(/\s+/);
    if (!newEmpName.trim() || nameParts.length < 2) {
      showCrmToast('Пожалуйста, укажите ФИО полностью (минимум Фамилия и Имя, как в паспорте).', 'error');
      return;
    }
    if (!newEmpRole.trim()) {
      showCrmToast('Пожалуйста, укажите должность специалиста в компании.', 'error');
      return;
    }
    if (!newEmpPhone.trim()) {
      showCrmToast('Пожалуйста, укажите контактный телефон сотрудника.', 'error');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!newEmpEmail.trim() || !emailRegex.test(newEmpEmail)) {
      showCrmToast('Пожалуйста, укажите корректный рабочий Email сотрудника.', 'error');
      return;
    }

    if (!newEmpPassword || !isPasswordValid) {
      showCrmToast('Пароль слишком короткий! Минимальная длина пароля — 4 символа.', 'error');
      return;
    }

    const yearsVal = parseInt(newEmpExpYears, 10) || 0;
    const monthsVal = parseInt(newEmpExpMonths, 10) || 0;
    let experienceStr = '';
    if (yearsVal > 0 && monthsVal > 0) {
      experienceStr = `${yearsVal} ${getYearsWord(yearsVal)} и ${monthsVal} ${getMonthsWord(monthsVal)}`;
    } else if (yearsVal > 0) {
      experienceStr = `${yearsVal} ${getYearsWord(yearsVal)}`;
    } else if (monthsVal > 0) {
      experienceStr = `${monthsVal} ${getMonthsWord(monthsVal)}`;
    } else {
      experienceStr = 'Без опыта';
    }

    const finalPhoto = newEmpPhotoFile || newEmpPhotoUrl || '/photo/hero-team-woman.jpg';
    const targetEmail = newEmpEmail.trim().toLowerCase();
    const existingIndex = agentsList.findIndex(
      (a: Agent) => a.email && a.email.toLowerCase() === targetEmail
    );

    const cleanNewTg =
      newEmpTelegram
        .trim()
        .replace(/^https?:\/\/(?:www\.)?t\.me\//i, '')
        .replace(/^@+/, '') || undefined;

    let updatedList: Agent[];
    if (existingIndex !== -1) {
      updatedList = [...agentsList];
      updatedList[existingIndex] = {
        ...updatedList[existingIndex],
        name: newEmpName.trim(),
        role: newEmpRole.trim(),
        experience: experienceStr,
        phone: newEmpPhone.trim(),
        telegram_username: cleanNewTg ?? updatedList[existingIndex].telegram_username,
        specialization: newEmpSpec,
        dealsCount: Number(newEmpDeals) || updatedList[existingIndex].dealsCount,
        password: newEmpPassword.trim(),
        photo: newEmpPhotoFile || newEmpPhotoUrl || updatedList[existingIndex].photo,
        hasLeadsAccess: true,
        isDismissed: false,
        status: 'active',
        assignedManagerName: newEmpManager || updatedList[existingIndex].assignedManagerName,
        description: newEmpDescription.trim() || undefined,
        achievements: newEmpAchievements.trim() || undefined,
      };
      showCrmToast(`Данные сотрудника ${newEmpName.trim()} (${newEmpEmail.trim()}) обновлены!`, 'success');
    } else {
      const newAgent: Agent = {
        id: newEmpId,
        name: newEmpName.trim(),
        photo: finalPhoto,
        role: newEmpRole.trim(),
        experience: experienceStr,
        rating: 5.0,
        phone: newEmpPhone.trim(),
        telegram_username: cleanNewTg,
        specialization: newEmpSpec,
        dealsCount: Number(newEmpDeals) || 0,
        isApproved: true,
        email: newEmpEmail.trim(),
        password: newEmpPassword.trim(),
        hasLeadsAccess: true,
        isDismissed: false,
        status: 'active',
        agencyName: 'ООО «АН Фаттория»',
        assignedManagerName: newEmpManager || undefined,
        description: newEmpDescription.trim() || undefined,
        achievements: newEmpAchievements.trim() || undefined,
      };
      updatedList = [...agentsList, newAgent];
      showCrmToast(`Специалист ${newAgent.name} зачислен в штат (${newAgent.email})`, 'success');
    }

    setAgentsList(updatedList);

    setNewEmpId(`emp-${Date.now()}`);
    setNewEmpName('');
    setNewEmpRole('');
    setNewEmpManager('');
    setNewEmpExpYears('3');
    setNewEmpExpMonths('6');
    setNewEmpPhone('');
    setNewEmpTelegram('');
    setNewEmpDeals(12);
    setNewEmpEmail('');
    setNewEmpPassword('');
    setNewEmpPhotoUrl('');
    setNewEmpPhotoFile(null);
    setPhotoPreviewBust(0);
    setNewEmpDescription('');
    setNewEmpAchievements('');
    setIsStaffFormExpanded(false);
  };

  const previewUrl = newEmpPhotoFile || newEmpPhotoUrl;
  const previewSrc =
    previewUrl && previewUrl.startsWith('/photo/agents/') && photoPreviewBust
      ? `${previewUrl}?v=${photoPreviewBust}`
      : previewUrl;

  return (
    <div className="space-y-8 animate-fade-in font-sans text-xs">
      {/* Header & Quick Action Bar */}
      <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-purple-500/10 text-purple-600 rounded-2xl">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-neutral-900">
                Кадровый реестр & Управление сотрудниками
              </h3>
              <p className="text-xs text-neutral-500 font-medium">
                Управление доступом, редактирование анкет, статус увольнения и публикация на сайте.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetStaffToRealEmployees}
              className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-[10px] font-bold uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer outline-none"
              title="Синхронизировать список сотрудников ООО «АН Фаттория» с сервером"
            >
              <RotateCcw className="w-3.5 h-3.5 text-stone-500" />
              Сброс к реальным 34
            </button>

            <button
              type="button"
              onClick={() => setIsStaffFormExpanded(!isStaffFormExpanded)}
              className={`px-4 py-2.5 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer outline-none shadow-sm ${
                isStaffFormExpanded
                  ? 'bg-stone-200 text-stone-800 hover:bg-stone-300'
                  : 'bg-purple-500 hover:bg-purple-400 text-neutral-950 shadow-purple-500/20'
              }`}
            >
              <Plus className={`w-3.5 h-3.5 transition-transform ${isStaffFormExpanded ? 'rotate-45' : ''}`} />
              {isStaffFormExpanded ? 'Скрыть форму' : 'Принять нового риэлтера'}
            </button>
          </div>
        </div>

        {/* Status Badges & Filtering Controls */}
        <div className="pt-4 border-t border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
            <input
              type="text"
              placeholder="Поиск по ФИО, телефону, роли или email..."
              value={staffSearch}
              onChange={(e) => {
                setStaffSearch(e.target.value);
                setEmployeesPage(1);
              }}
              className="w-full bg-stone-50 border border-stone-200 text-neutral-900 rounded-xl pl-9 pr-8 py-2 text-xs focus:bg-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all font-medium"
            />
            {staffSearch && (
              <button
                type="button"
                onClick={() => setStaffSearch('')}
                className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setStaffStatusFilter('all');
                setEmployeesPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                staffStatusFilter === 'all'
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Все ({agentsList.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffStatusFilter('active');
                setEmployeesPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                staffStatusFilter === 'active'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-sm'
                  : 'text-emerald-700 hover:text-emerald-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
              В штате ({activeStaff.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setStaffStatusFilter('dismissed');
                setEmployeesPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer ${
                staffStatusFilter === 'dismissed'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200 shadow-sm'
                  : 'text-rose-700 hover:text-rose-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
              Уволенные ({dismissedStaff.length})
            </button>
          </div>
        </div>
      </div>

      {/* Employee Addition Form (Collapsible) */}
      {isStaffFormExpanded && (
        <div className="bg-white p-6 md:p-8 rounded-3xl space-y-6 border border-purple-200/80 shadow-lg animate-scale-in">
          <div className="flex items-center justify-between pb-3 border-b border-stone-100">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 text-purple-600 rounded-xl">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-neutral-900">
                  Форма зачисления нового специалиста
                </h4>
                <p className="text-[11px] text-neutral-500 font-medium">
                  После сохранения специалист получит доступ к личному кабинету.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsStaffFormExpanded(false)}
              className="p-1.5 text-stone-400 hover:text-stone-600 hover:bg-stone-100 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 text-xs font-sans">
            {/* Left Block: Personal & Professional Data */}
            <div className="xl:col-span-8 space-y-6">
              <div className="space-y-4">
                <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-stone-400" />
                  1. Личные данные риэлтера
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      ФИО полностью (как в паспорте) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Напр. Ковальчук Артем"
                      value={newEmpName}
                      onChange={(e) => setNewEmpName(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-semibold"
                    />
                    {newEmpName && newEmpName.trim().split(/\s+/).length < 2 && (
                      <p className="text-[10px] text-purple-600 font-medium mt-1">
                        Укажите ФИО полностью (минимум Фамилия и Имя)
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      Номер телефона для связи и документов <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Напр. +375 (29) 123-45-67"
                      value={newEmpPhone}
                      onChange={(e) => setNewEmpPhone(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-stone-100">
                <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-stone-400" />
                  2. Профессиональный профиль и опыт
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="block text-[10px] text-neutral-600 uppercase font-black">
                      Должность (текущая роль в компании) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      {['Риэлтер', 'Руководитель'].map((rolePreset) => (
                        <button
                          key={rolePreset}
                          type="button"
                          onClick={() => setNewEmpRole(rolePreset)}
                          className={`px-3 py-1 text-[10px] font-black rounded-lg border transition-all cursor-pointer ${
                            newEmpRole === rolePreset
                              ? 'bg-purple-500 text-neutral-950 border-purple-500'
                              : 'bg-stone-50 text-stone-700 border-stone-250 hover:bg-stone-100'
                          }`}
                        >
                          {rolePreset}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Риэлтер"
                      value={newEmpRole}
                      onChange={(e) => setNewEmpRole(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      Назначить руководителя / куратора (Менеджер)
                    </label>
                    <select
                      value={newEmpManager}
                      onChange={(e) => setNewEmpManager(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none cursor-pointer font-bold"
                    >
                      <option value="">-- Без руководителя (Подчинение Админу) --</option>
                      {agentsList.map((a) => (
                        <option key={a.id} value={a.name}>
                          {a.name} ({a.role || 'Сотрудник'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-[10px] text-neutral-600 uppercase font-black">
                      Стаж в сфере недвижимости <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <select
                          value={newEmpExpYears}
                          onChange={(e) => setNewEmpExpYears(e.target.value)}
                          className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-2.5 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none cursor-pointer font-semibold"
                        >
                          {Array.from({ length: 31 }, (_, i) => (
                            <option key={i} value={i}>
                              {i} {getYearsWord(i)}
                            </option>
                          ))}
                        </select>
                        <span className="text-[9px] text-stone-400 font-bold uppercase tracking-wider pl-1">
                          Лет
                        </span>
                      </div>
                      <div className="space-y-1">
                        <select
                          value={newEmpExpMonths}
                          onChange={(e) => setNewEmpExpMonths(e.target.value)}
                          className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-2.5 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none cursor-pointer font-semibold"
                        >
                          {Array.from({ length: 12 }, (_, i) => (
                            <option key={i} value={i}>
                              {i} {getMonthsWord(i)}
                            </option>
                          ))}
                        </select>
                        <span className="text-[9px] text-stone-400 font-bold uppercase tracking-wider pl-1">
                          Месяцев
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      Сектор работы
                    </label>
                    <select
                      value={newEmpSpec}
                      onChange={(e) => setNewEmpSpec(e.target.value as any)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none cursor-pointer font-bold transition-all"
                    >
                      <option value="sale">Минский рынок жилья</option>
                      <option value="rent">Аренда и Обмены</option>
                      <option value="assessment">Коммерческая недвижимость</option>
                      <option value="houses">Дома и Коттеджи</option>
                      <option value="all">Универсальный сектор</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      Закрытых сделок
                    </label>
                    <input
                      type="number"
                      value={newEmpDeals}
                      onChange={(e) => setNewEmpDeals(Number(e.target.value) || 0)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                      Рабочий Email риэлтера <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      placeholder="Напр. artem@fattoria.by"
                      value={newEmpEmail}
                      onChange={(e) => setNewEmpEmail(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-semibold font-sans"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1.5">
                    Telegram username (ник без @)
                  </label>
                  <input
                    type="text"
                    placeholder="Напр. lapushinsky_rielt (или @username)"
                    value={newEmpTelegram}
                    onChange={(e) => setNewEmpTelegram(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-semibold font-sans"
                  />
                </div>
              </div>

              {/* Description & Achievements */}
              <div className="space-y-4 pt-4 border-t border-stone-100">
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-2">
                      <Award className="w-4 h-4 text-stone-400" />
                      3. Описание риэлтера для сайта (раздел «О специалисте»)
                    </h4>
                    <span className="text-[10px] font-bold text-stone-400">Отображается на странице риэлтера</span>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Напр. Специализируется на продаже квартир в Минске, альтернативных сделках и юридическом сопровождении."
                    value={newEmpDescription}
                    onChange={(e) => setNewEmpDescription(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-neutral-850 rounded-xl p-3.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-medium leading-relaxed"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-2">
                      <Award className="w-4 h-4 text-stone-400" />
                      Достижения и сертификаты
                    </h4>
                    <span className="text-[10px] font-bold text-stone-400">Необязательно</span>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Напр. За прошлый год успешно закрыл 24 сделки. Аттестованный риэлтер Минюста РБ."
                    value={newEmpAchievements}
                    onChange={(e) => setNewEmpAchievements(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-neutral-850 rounded-xl p-3.5 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none transition-all font-medium leading-relaxed"
                  />
                </div>
              </div>
            </div>

            {/* Right Block: Photo Upload & Security Credentials */}
            <div className="xl:col-span-4 space-y-6 bg-stone-50/50 p-5 rounded-2xl border border-stone-200/40">
              <div className="space-y-4">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-2">
                  <Upload className="w-4 h-4 text-purple-600" />
                  4. Фотография сотрудника
                </h4>

                <div className="flex flex-col items-center gap-4 text-center">
                  <div className="w-24 h-24 rounded-full bg-white border-2 border-stone-200 overflow-hidden shrink-0 flex items-center justify-center relative shadow-sm group">
                    {previewSrc ? (
                      <img src={previewSrc} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-stone-400 text-[10px] font-bold p-3 flex flex-col items-center gap-1">
                        <Users className="w-6 h-6 opacity-30" />
                        <span>Без фото</span>
                      </div>
                    )}

                    {(newEmpPhotoFile || newEmpPhotoUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewEmpPhotoFile(null);
                          setNewEmpPhotoUrl('');
                          setPhotoPreviewBust(0);
                        }}
                        className="absolute inset-0 bg-black/60 text-white text-[10px] uppercase font-black opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                      >
                        Сбросить
                      </button>
                    )}
                  </div>

                  <div className="w-full space-y-3 text-left">
                    <div className="space-y-1">
                      <label className="block text-[9px] uppercase font-black text-neutral-500">
                        {isUploadingPhoto ? 'Загрузка файла на сервер...' : 'Прикрепить файл с компьютера'}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingPhoto}
                        onChange={handleImageUpload}
                        className="block w-full text-[10px] text-stone-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-stone-300 file:text-[10px] file:font-bold file:bg-white file:text-stone-700 hover:file:bg-purple-500 hover:file:text-neutral-900 file:cursor-pointer cursor-pointer disabled:opacity-50"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] uppercase font-black text-neutral-500">
                        Или ссылка / путь к фото
                      </label>
                      <div className="relative">
                        <Link className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-stone-400" />
                        <input
                          type="text"
                          placeholder="/photo/agents/... или https://..."
                          value={newEmpPhotoUrl}
                          onChange={(e) => setNewEmpPhotoUrl(e.target.value)}
                          className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg pl-8 pr-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-stone-200">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-2">
                  <Lock className="w-4 h-4 text-purple-600" />
                  5. Безопасность кабинета
                </h4>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] text-neutral-600 uppercase font-black">
                      Желаемый пароль риэлтера <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Введите пароль (напр. Agent2026)"
                      value={newEmpPassword}
                      onChange={(e) => setNewEmpPassword(e.target.value)}
                      className={`w-full bg-white border text-neutral-850 rounded-lg px-3 py-2.5 text-xs focus:ring-2 focus:ring-purple-500/10 outline-none transition-all font-mono font-bold ${
                        newEmpPassword ? (isPasswordValid ? 'border-emerald-500' : 'border-rose-300') : 'border-stone-300'
                      }`}
                    />
                  </div>

                  <div className="p-3 bg-white border border-stone-150 rounded-xl space-y-2 text-[10px] font-medium text-stone-600 shadow-inner">
                    <p className="font-bold text-[9px] uppercase tracking-wider text-stone-400 mb-1">
                      Требования к паролю:
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span className={passLengthOk ? 'text-emerald-600' : 'text-stone-300'}>
                        <Check className={`w-3.5 h-3.5 stroke-[3] ${passLengthOk ? 'opacity-100' : 'opacity-30'}`} />
                      </span>
                      <span className={passLengthOk ? 'text-emerald-700 font-bold' : 'text-stone-500'}>
                        Не менее 4 символов
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-stone-100 gap-3">
            <button
              type="button"
              onClick={() => setIsStaffFormExpanded(false)}
              className="px-5 py-3 text-stone-600 hover:bg-stone-100 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={handleCreateEmployee}
              className={`px-8 py-3.5 font-black text-xs uppercase tracking-widest rounded-xl transition-all cursor-pointer outline-none shadow-md ${
                newEmpName && newEmpRole && newEmpPhone && newEmpEmail && isPasswordValid
                  ? 'bg-neutral-900 hover:bg-purple-500 text-white hover:text-neutral-900 hover:shadow-lg'
                  : 'bg-stone-150 text-stone-400 cursor-not-allowed border border-stone-200'
              }`}
            >
              Принять в штат & Выдать доступ
            </button>
          </div>
        </div>
      )}

      {/* Employees Staff Grid */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-2 border-b border-stone-200 gap-2">
          <h3 className="text-xs font-black uppercase text-neutral-600 tracking-wider flex items-center gap-2">
            <span>Список специалистов</span>
            <span className="bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full font-mono text-[11px]">
              {filteredAgents.length} из {agentsList.length}
            </span>
          </h3>
          <span className="text-[10px] text-stone-500 font-medium">
            Нажмите <span className="font-bold text-purple-700">«Редактировать»</span> для изменения данных или увольнения
          </span>
        </div>

        {filteredAgents.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-stone-200 space-y-3">
            <Users className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="text-sm font-bold text-neutral-800">Сотрудники не найдены</p>
            <p className="text-xs text-stone-400">Попробуйте изменить поисковый запрос или сбросить фильтры.</p>
            {staffSearch && (
              <button
                type="button"
                onClick={() => setStaffSearch('')}
                className="px-4 py-2 bg-purple-500 text-neutral-950 text-xs font-black uppercase tracking-wider rounded-xl cursor-pointer"
              >
                Очистить поиск
              </button>
            )}
          </div>
        ) : (
          (() => {
            const employeesPerPage = 6;
            const totalEmployeesPages = Math.ceil(filteredAgents.length / employeesPerPage) || 1;
            const employeesPageClamped = Math.min(employeesPage, totalEmployeesPages);
            const paginatedEmployees = filteredAgents.slice(
              (employeesPageClamped - 1) * employeesPerPage,
              employeesPageClamped * employeesPerPage
            );

            return (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {paginatedEmployees.map((agent: Agent) => {
                    const isDismissed = agent.isDismissed || agent.status === 'dismissed';

                    return (
                      <div
                        key={agent.id}
                        className={`p-5 bg-white border rounded-3xl shadow-sm transition-all flex flex-col justify-between space-y-4 hover:shadow-md ${
                          isDismissed
                            ? 'border-rose-200 bg-rose-50/20 opacity-85'
                            : 'border-stone-200 hover:border-purple-500/50'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            {isDismissed ? (
                              <span className="text-[9px] uppercase tracking-wider font-extrabold text-rose-700 bg-rose-100/80 px-2.5 py-1 rounded-full flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                                Уволен (Скрыт с сайта)
                              </span>
                            ) : (
                              <span className="text-[9px] uppercase tracking-wider font-extrabold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-full flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                В штате (На сайте)
                              </span>
                            )}

                            <span className="text-[9px] font-bold text-stone-400 uppercase tracking-wider">
                              {agent.agencyName || 'АН Фаттория'}
                            </span>
                          </div>

                          <div className="flex items-start gap-3.5 pt-1">
                            <div className="w-14 h-14 rounded-2xl overflow-hidden border border-stone-200 shrink-0 relative bg-stone-900">
                              <AgentBrandAvatar
                                photo={agent.photo}
                                name={agent.name}
                                size="md"
                                className={`w-full h-full object-cover ${isDismissed ? 'grayscale opacity-60' : ''}`}
                                showBadge={false}
                              />
                            </div>

                            <div className="min-w-0 flex-1 space-y-0.5">
                              <h4 className="text-xs font-black text-neutral-900 leading-tight">{agent.name}</h4>
                              <p className="text-[10px] text-purple-700 font-bold leading-tight truncate">
                                {agent.role || 'Риэлтер'}
                              </p>
                              <p className="text-[10px] text-stone-500 font-medium">
                                Аттестован Минюстом РБ
                                {agent.dealsCount !== undefined && (
                                  <>
                                    {' '}
                                    • Сделок: <span className="text-neutral-800 font-bold">{agent.dealsCount}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-100 text-[10px] space-y-1.5 font-medium text-stone-600">
                            <div className="flex justify-between items-center">
                              <span className="text-stone-400">Телефон:</span>
                              <a
                                href={`tel:${agent.phone}`}
                                className="font-bold text-neutral-900 hover:text-purple-600 transition-colors"
                              >
                                {agent.phone || '+375 (29) 000-00-00'}
                              </a>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-stone-400">Логин / Email:</span>
                              <span className="font-mono font-bold text-neutral-800 truncate max-w-[170px]" title={agent.email}>
                                {agent.email || `${agent.name.toLowerCase().replace(/\s+/g, '')}@fattoria.by`}
                              </span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-stone-400">Статус CRM:</span>
                              <span
                                className={`font-bold px-1.5 py-0.5 rounded border ${
                                  isDismissed
                                    ? 'text-rose-700 bg-rose-50 border-rose-200/50'
                                    : 'text-emerald-700 bg-emerald-50 border-emerald-200/50'
                                }`}
                              >
                                {isDismissed ? 'Доступ закрыт' : agent.isAdmin ? 'Администратор' : 'Доступ активен'}
                              </span>
                            </div>
                          </div>

                          {(agent.description || agent.achievements) && (
                            <div className="p-2.5 bg-purple-50/40 rounded-xl border border-purple-500/10 text-[10px] text-stone-600 line-clamp-2 leading-relaxed italic">
                              «{agent.description || agent.achievements}»
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-3 border-t border-stone-100">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenEditAgent(agent)}
                              className="flex-1 py-2 bg-neutral-900 hover:bg-purple-500 text-white hover:text-neutral-950 font-black text-[10px] uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer outline-none shadow-sm"
                            >
                              <Edit3 className="w-3 h-3" />
                              Редактировать
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleDismissAgent(agent)}
                              className={`py-2 px-3 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer outline-none border ${
                                isDismissed
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              }`}
                              title={isDismissed ? 'Восстановить в активный штат' : 'Уволить специалиста'}
                            >
                              {isDismissed ? (
                                <>
                                  <UserPlus className="w-3 h-3 text-emerald-600" />
                                  Восстановить
                                </>
                              ) : (
                                <>
                                  <UserMinus className="w-3 h-3 text-rose-600" />
                                  Уволить
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = agentsList.map((a: Agent) => {
                                  if (a.id === agent.id) {
                                    const newVal = !a.hasLeadsAccess;
                                    if (loggedInAgent && loggedInAgent.id === a.id) {
                                      const updatedLoggedIn = { ...loggedInAgent, hasLeadsAccess: newVal };
                                      setLoggedInAgent(updatedLoggedIn);
                                      localStorage.setItem('fp_logged_agent', JSON.stringify(updatedLoggedIn));
                                    }
                                    return { ...a, hasLeadsAccess: newVal };
                                  }
                                  return a;
                                });
                                setAgentsList(updated);
                              }}
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                                agent.hasLeadsAccess
                                  ? 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                                  : 'text-stone-400 bg-stone-100 hover:bg-stone-200'
                              }`}
                            >
                              <Shield className="w-2.5 h-2.5" />
                              {agent.hasLeadsAccess ? 'Доступ к лидам: Да' : 'Доступ к лидам: Нет'}
                            </button>

                            {agent.id !== 'admin' && (
                              <button
                                type="button"
                                onClick={() => onDeleteAgentPermanently(agent)}
                                className="text-[9px] font-bold text-stone-400 hover:text-rose-600 hover:bg-rose-50 p-1 rounded-md transition-all cursor-pointer"
                                title="Полностью удалить из базы CRM"
                              >
                                <Trash className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <CrmPagination
                  currentPage={employeesPageClamped}
                  totalPages={totalEmployeesPages}
                  onPageChange={setEmployeesPage}
                />
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}
