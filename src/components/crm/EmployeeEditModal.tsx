'use client';

import React, { useEffect, useState } from 'react';
import {
  Edit3, X, UserPlus, UserMinus, UserCheck, Briefcase,
  Award, Upload, Users, Lock, Trash, Check
} from 'lucide-react';
import type { Agent } from '@/types';

interface EmployeeEditModalProps {
  editingAgent: Agent;
  agentsList: Agent[];
  setAgentsList: (list: Agent[]) => void;
  loggedInAgent: Agent | null;
  setLoggedInAgent: (agent: Agent | null) => void;
  loadCabinetData?: () => Promise<void>;
  reloadPublicData?: () => Promise<void> | void;
  showCrmToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  onNotify: (message: string) => void;
  onClose: () => void;
  onDeletePermanently: (agent: Agent) => void;
}

function parseExperience(exp: string): { years: string; months: string } {
  const numMatch = exp.match(/(\d+)/g);
  if (numMatch && numMatch.length >= 2) {
    return { years: numMatch[0], months: numMatch[1] };
  }
  if (numMatch && numMatch.length === 1) {
    return { years: numMatch[0], months: '0' };
  }
  return { years: '3', months: '0' };
}

export function EmployeeEditModal({
  editingAgent,
  agentsList,
  setAgentsList,
  loggedInAgent,
  setLoggedInAgent,
  loadCabinetData,
  reloadPublicData,
  showCrmToast,
  onNotify,
  onClose,
  onDeletePermanently,
}: EmployeeEditModalProps) {
  const initExp = parseExperience(editingAgent.experience || '');

  const [editEmpName, setEditEmpName] = useState(editingAgent.name || '');
  const [editEmpRole, setEditEmpRole] = useState(editingAgent.role || 'Риэлтер');
  const [editEmpPhone, setEditEmpPhone] = useState(editingAgent.phone || '+375 ');
  const [editEmpEmail, setEditEmpEmail] = useState(editingAgent.email || '');
  const [editEmpTelegram, setEditEmpTelegram] = useState(editingAgent.telegram_username || '');
  const [editEmpPassword, setEditEmpPassword] = useState('');
  const [editEmpExpYears, setEditEmpExpYears] = useState(initExp.years);
  const [editEmpExpMonths, setEditEmpExpMonths] = useState(initExp.months);
  const [editEmpSpec, setEditEmpSpec] = useState<'sale' | 'rent' | 'assessment' | 'commercial' | 'houses' | 'all'>(
    (editingAgent.specialization as any) || 'sale'
  );
  const [editEmpDeals, setEditEmpDeals] = useState<number>(editingAgent.dealsCount || 0);
  const [editEmpAchievements, setEditEmpAchievements] = useState(editingAgent.achievements || '');
  const [editEmpDescription, setEditEmpDescription] = useState(editingAgent.description || '');
  const [editEmpPhotoUrl, setEditEmpPhotoUrl] = useState(
    editingAgent.photo && !editingAgent.photo.startsWith('data:') ? editingAgent.photo : ''
  );
  const [editEmpPhotoFile, setEditEmpPhotoFile] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoPreviewBust, setPhotoPreviewBust] = useState(0);
  const [editEmpIsDismissed, setEditEmpIsDismissed] = useState<boolean>(
    editingAgent.isDismissed ?? (editingAgent.status === 'dismissed')
  );
  const [editEmpHasLeadsAccess, setEditEmpHasLeadsAccess] = useState<boolean>(
    editingAgent.hasLeadsAccess ?? true
  );
  const [editEmpIsAdmin] = useState<boolean>(editingAgent.isAdmin ?? false);
  const [editEmpManager, setEditEmpManager] = useState(editingAgent.assignedManagerName || '');

  useEffect(() => {
    const exp = parseExperience(editingAgent.experience || '');
    setEditEmpName(editingAgent.name || '');
    setEditEmpRole(editingAgent.role || 'Риэлтер');
    setEditEmpPhone(editingAgent.phone || '+375 ');
    setEditEmpEmail(editingAgent.email || '');
    setEditEmpTelegram(editingAgent.telegram_username || '');
    setEditEmpPassword('');
    setEditEmpExpYears(exp.years);
    setEditEmpExpMonths(exp.months);
    setEditEmpSpec((editingAgent.specialization as any) || 'sale');
    setEditEmpDeals(editingAgent.dealsCount || 0);
    setEditEmpDescription(editingAgent.description || '');
    setEditEmpAchievements(editingAgent.achievements || '');
    setEditEmpPhotoUrl(editingAgent.photo && !editingAgent.photo.startsWith('data:') ? editingAgent.photo : '');
    setEditEmpPhotoFile(null);
    setPhotoPreviewBust(0);
    setEditEmpIsDismissed(editingAgent.isDismissed ?? (editingAgent.status === 'dismissed'));
    setEditEmpHasLeadsAccess(editingAgent.hasLeadsAccess ?? true);
    setEditEmpManager(editingAgent.assignedManagerName || '');
  }, [editingAgent]);

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('agentId', editingAgent.id);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        showCrmToast(data?.error || 'Не удалось загрузить фото сотрудника', 'error');
        return;
      }

      setEditEmpPhotoFile(data.url);
      setEditEmpPhotoUrl(data.url);
      setPhotoPreviewBust(Date.now());
      showCrmToast('Фотография загружена на сервер', 'success');
    } catch (err: any) {
      showCrmToast('Ошибка загрузки фото: ' + (err?.message || 'сеть недоступна'), 'error');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveEditEmployee = async () => {
    if (!editEmpName.trim()) {
      showCrmToast('Пожалуйста, укажите ФИО специалиста.', 'error');
      return;
    }
    if (!editEmpPhone.trim()) {
      showCrmToast('Пожалуйста, укажите контактный телефон специалиста.', 'error');
      return;
    }

    const yearsVal = parseInt(editEmpExpYears, 10) || 0;
    const monthsVal = parseInt(editEmpExpMonths, 10) || 0;
    const getYearsW = (y: number) => {
      if (y % 10 === 1 && y % 100 !== 11) return 'год';
      if ([2, 3, 4].includes(y % 10) && ![12, 13, 14].includes(y % 100)) return 'года';
      return 'лет';
    };
    const getMonthsW = (m: number) => {
      if (m % 10 === 1 && m % 100 !== 11) return 'месяц';
      if ([2, 3, 4].includes(m % 10) && ![12, 13, 14].includes(m % 100)) return 'месяца';
      return 'месяцев';
    };

    let experienceStr = 'Без опыта';
    if (yearsVal > 0 && monthsVal > 0) {
      experienceStr = `${yearsVal} ${getYearsW(yearsVal)} и ${monthsVal} ${getMonthsW(monthsVal)}`;
    } else if (yearsVal > 0) {
      experienceStr = `${yearsVal} ${getYearsW(yearsVal)}`;
    } else if (monthsVal > 0) {
      experienceStr = `${monthsVal} ${getMonthsW(monthsVal)}`;
    }

    const finalPhoto = editEmpPhotoFile || editEmpPhotoUrl || editingAgent.photo || '/photo/hero-team-woman.jpg';
    const cleanTelegram = editEmpTelegram
      .trim()
      .replace(/^https?:\/\/(?:www\.)?t\.me\//i, '')
      .replace(/^@+/, '');

    const payload: Record<string, any> = {
      name: editEmpName.trim(),
      role: editEmpRole.trim() || 'Риэлтер',
      phone: editEmpPhone.trim(),
      email: editEmpEmail.trim(),
      telegram_username: cleanTelegram,
      experience: experienceStr,
      specialization: editEmpSpec,
      dealsCount: Number(editEmpDeals) || 0,
      description: editEmpDescription.trim() || null,
      achievements: editEmpAchievements.trim() || null,
      photo: finalPhoto,
      isDismissed: editEmpIsDismissed,
      status: editEmpIsDismissed ? 'dismissed' : 'active',
      hasLeadsAccess: editEmpHasLeadsAccess,
      isAdmin: editEmpIsAdmin,
      assignedManagerName: editEmpManager || undefined,
    };

    if (editEmpPassword.trim()) {
      payload.password = editEmpPassword.trim();
    }

    try {
      const res = await fetch(`/api/agents/${editingAgent.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showCrmToast('Ошибка сохранения: ' + (err.error || 'неизвестная'), 'error');
        return;
      }

      const data = await res.json().catch(() => ({}));
      const savedAgent: Agent | undefined = data?.agent || (data?.id ? data : undefined);

      if (loadCabinetData) {
        await loadCabinetData();
        await reloadPublicData?.();
      } else {
        const updated = agentsList.map((a: Agent) => {
          if (a.id === editingAgent.id) {
            return (
              savedAgent || {
                ...a,
                ...payload,
                description: editEmpDescription.trim() || undefined,
                achievements: editEmpAchievements.trim() || undefined,
                password: '',
              }
            );
          }
          return a;
        });
        setAgentsList(updated);
      }

      if (loggedInAgent && loggedInAgent.id === editingAgent.id) {
        const updatedLoggedIn = savedAgent || {
          ...loggedInAgent,
          name: editEmpName.trim(),
          role: editEmpRole.trim(),
          phone: editEmpPhone.trim(),
          email: editEmpEmail.trim(),
          telegram_username: cleanTelegram || undefined,
          description: editEmpDescription.trim() || undefined,
          achievements: editEmpAchievements.trim() || undefined,
          photo: finalPhoto,
          hasLeadsAccess: editEmpHasLeadsAccess,
          isAdmin: editEmpIsAdmin,
        };
        setLoggedInAgent(updatedLoggedIn);
      }

      onClose();
      onNotify(`Данные сотрудника ${editEmpName.trim()} успешно сохранены в CRM!`);
    } catch (error: any) {
      showCrmToast('Ошибка сети при сохранении: ' + error.message, 'error');
    }
  };

  const previewUrl = editEmpPhotoFile || editEmpPhotoUrl;
  const previewSrc =
    previewUrl && previewUrl.startsWith('/photo/agents/') && photoPreviewBust
      ? `${previewUrl}?v=${photoPreviewBust}`
      : previewUrl;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-neutral-950/70 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden border border-stone-200 animate-scale-in my-8">
        {/* Modal Header */}
        <div className="bg-neutral-900 px-6 py-5 flex items-center justify-between text-white border-b border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-500 text-neutral-950 rounded-xl flex items-center justify-center font-black">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                <span>Редактирование профиля: {editingAgent.name}</span>
                {editEmpIsDismissed ? (
                  <span className="text-[9px] bg-rose-500/30 text-rose-300 px-2 py-0.5 rounded-full font-bold">
                    🔴 Уволен
                  </span>
                ) : (
                  <span className="text-[9px] bg-emerald-500/30 text-emerald-300 px-2 py-0.5 rounded-full font-bold">
                    🟢 В штате
                  </span>
                )}
              </h3>
              <p className="text-[10px] font-bold text-stone-400">
                ID: {editingAgent.id} • {editingAgent.agencyName || 'ООО «АН Фаттория»'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-white hover:bg-neutral-800 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 md:p-8 space-y-6 max-h-[75vh] overflow-y-auto font-sans text-xs">
          {/* Status Switcher Banner */}
          <div
            className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              editEmpIsDismissed ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <div className="space-y-0.5">
              <span
                className={`text-[10px] font-black uppercase tracking-wider ${
                  editEmpIsDismissed ? 'text-rose-800' : 'text-emerald-800'
                }`}
              >
                {editEmpIsDismissed
                  ? 'Сотрудник уволен (Скрыт с сайта)'
                  : 'Сотрудник в активном штате (Отображается на сайте)'}
              </span>
              <p className="text-[11px] text-stone-600 font-medium">
                {editEmpIsDismissed
                  ? 'Анкета не показывается на публичной странице «Наша команда».'
                  : 'Анкета доступна клиентам на сайте и в каталоге специалистов.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEditEmpIsDismissed(!editEmpIsDismissed)}
              className={`px-4 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm ${
                editEmpIsDismissed
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {editEmpIsDismissed ? (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  Восстановить в штат
                </>
              ) : (
                <>
                  <UserMinus className="w-3.5 h-3.5" />
                  Уволить сотрудника
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left Column: Core inputs */}
            <div className="md:col-span-8 space-y-5">
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" /> 1. Личные и контактные данные
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      ФИО специалиста <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={editEmpName}
                      onChange={(e) => setEditEmpName(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                      placeholder="Фамилия Имя Отчество"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Номер телефона <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={editEmpPhone}
                      onChange={(e) => setEditEmpPhone(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                      placeholder="+375 (29) 123-45-67"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Telegram username (ник без @, для кнопки на странице риэлтера)
                    </label>
                    <input
                      type="text"
                      value={editEmpTelegram}
                      onChange={(e) => setEditEmpTelegram(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                      placeholder="Напр. lapushinsky_rielt (если пусто — ссылка на Telegram по номеру телефона)"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-stone-100">
                <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" /> 2. Должность и куратор
                </h4>

                <div className="space-y-2">
                  <label className="block text-[10px] text-neutral-600 uppercase font-black">
                    Должность в компании <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {['Риэлтер', 'Руководитель'].map((rolePreset) => (
                      <button
                        key={rolePreset}
                        type="button"
                        onClick={() => setEditEmpRole(rolePreset)}
                        className={`px-3 py-1 text-[10px] font-black rounded-lg border transition-all cursor-pointer ${
                          editEmpRole === rolePreset
                            ? 'bg-purple-500 text-neutral-950 border-purple-500'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {rolePreset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={editEmpRole}
                    onChange={(e) => setEditEmpRole(e.target.value)}
                    className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                    placeholder="Риэлтер"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Руководитель / Куратор
                    </label>
                    <select
                      value={editEmpManager}
                      onChange={(e) => setEditEmpManager(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none cursor-pointer"
                    >
                      <option value="">-- Без руководителя --</option>
                      {agentsList
                        .filter((a) => a.id !== editingAgent.id)
                        .map((a) => (
                          <option key={a.id} value={a.name}>
                            {a.name} ({a.role || 'Сотрудник'})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Сектор работы
                    </label>
                    <select
                      value={editEmpSpec}
                      onChange={(e) => setEditEmpSpec(e.target.value as any)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none cursor-pointer"
                    >
                      <option value="sale">Минский рынок жилья</option>
                      <option value="rent">Аренда и Обмены</option>
                      <option value="assessment">Коммерческая недвижимость</option>
                      <option value="houses">Дома и Коттеджи</option>
                      <option value="all">Универсальный сектор</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-stone-100">
                <h4 className="text-xs font-black uppercase text-stone-400 tracking-wider flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" /> 3. Опыт и статистика
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Стаж (Лет)
                    </label>
                    <select
                      value={editEmpExpYears}
                      onChange={(e) => setEditEmpExpYears(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-2.5 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none cursor-pointer"
                    >
                      {Array.from({ length: 31 }, (_, i) => (
                        <option key={i} value={i}>
                          {i} лет
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Стаж (Месяцев)
                    </label>
                    <select
                      value={editEmpExpMonths}
                      onChange={(e) => setEditEmpExpMonths(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-2.5 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none cursor-pointer"
                    >
                      {Array.from({ length: 12 }, (_, i) => (
                        <option key={i} value={i}>
                          {i} мес.
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Закрытых сделок
                    </label>
                    <input
                      type="number"
                      value={editEmpDeals}
                      onChange={(e) => setEditEmpDeals(Number(e.target.value) || 0)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-stone-100">
                <div className="space-y-1.5">
                  <label className="block text-[10px] text-neutral-600 uppercase font-black">
                    Описание риэлтера (текст в блоке «О специалисте» на сайте)
                  </label>
                  <textarea
                    rows={4}
                    value={editEmpDescription}
                    onChange={(e) => setEditEmpDescription(e.target.value)}
                    placeholder="Напр.: Специализируется на продаже квартир, альтернативных сделках и юридическом сопровождении в Минске..."
                    className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl p-3 text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none leading-relaxed font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] text-neutral-600 uppercase font-black">
                    Достижения и сертификаты (опционально)
                  </label>
                  <textarea
                    rows={2}
                    value={editEmpAchievements}
                    onChange={(e) => setEditEmpAchievements(e.target.value)}
                    placeholder="Краткое описание достижений и специализации..."
                    className="w-full bg-white border border-stone-300 text-neutral-900 rounded-xl p-3 text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none leading-relaxed font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Photo & Security */}
            <div className="md:col-span-4 space-y-5 bg-stone-50 p-4 rounded-2xl border border-stone-200/60">
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-purple-600" /> Фото профиля
                </h4>

                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="w-24 h-24 rounded-2xl bg-white border-2 border-stone-200 overflow-hidden shrink-0 flex items-center justify-center relative shadow-sm group">
                    {previewSrc ? (
                      <img src={previewSrc} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-stone-400 text-[10px] font-bold p-3 flex flex-col items-center gap-1">
                        <Users className="w-6 h-6 opacity-30" />
                        <span>Без фото</span>
                      </div>
                    )}

                    {(editEmpPhotoFile || editEmpPhotoUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditEmpPhotoFile(null);
                          setEditEmpPhotoUrl('');
                          setPhotoPreviewBust(0);
                        }}
                        className="absolute inset-0 bg-black/60 text-white text-[10px] uppercase font-black opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                      >
                        Сбросить
                      </button>
                    )}
                  </div>

                  <div className="w-full space-y-2 text-left">
                    <div className="space-y-1">
                      <label className="block text-[9px] uppercase font-black text-neutral-500">
                        {isUploadingPhoto ? 'Загрузка файла...' : 'Загрузить новый файл'}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingPhoto}
                        onChange={handleEditImageUpload}
                        className="block w-full text-[10px] text-stone-500 file:mr-2 file:py-1 file:px-2 file:rounded-md file:border file:border-stone-300 file:text-[9px] file:font-bold file:bg-white file:text-stone-700 hover:file:bg-purple-500 hover:file:text-neutral-900 file:cursor-pointer cursor-pointer disabled:opacity-50"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] uppercase font-black text-neutral-500">
                        Или ссылка / путь к фото
                      </label>
                      <input
                        type="text"
                        placeholder="/photo/agents/... или https://..."
                        value={editEmpPhotoUrl}
                        onChange={(e) => setEditEmpPhotoUrl(e.target.value)}
                        className="w-full bg-white border border-stone-300 text-neutral-850 rounded-lg px-2.5 py-1.5 text-[11px] focus:ring-1 focus:ring-purple-500 outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-stone-200">
                <h4 className="text-xs font-black uppercase text-stone-500 tracking-wider flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-purple-600" /> Доступ в CRM
                </h4>

                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Логин / Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={editEmpEmail}
                      onChange={(e) => setEditEmpEmail(e.target.value)}
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:ring-1 focus:ring-purple-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-neutral-600 uppercase font-black mb-1">
                      Новый пароль (оставьте пустым, чтобы не менять)
                    </label>
                    <input
                      type="text"
                      value={editEmpPassword}
                      onChange={(e) => setEditEmpPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full bg-white border border-stone-300 text-neutral-900 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold focus:ring-1 focus:ring-purple-500 outline-none text-purple-800 bg-purple-50/40"
                    />
                  </div>

                  <div className="pt-2 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editEmpHasLeadsAccess}
                        onChange={(e) => setEditEmpHasLeadsAccess(e.target.checked)}
                        className="w-4 h-4 text-purple-600 rounded border-stone-300 focus:ring-purple-500"
                      />
                      <span className="text-[10px] font-bold text-neutral-800">
                        Доступ к лидам и базе клиентов
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
          {editingAgent.id !== 'admin' ? (
            <button
              type="button"
              onClick={() => onDeletePermanently(editingAgent)}
              className="px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-rose-600 hover:text-rose-800 hover:bg-rose-100/60 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
            >
              <Trash className="w-3.5 h-3.5" />
              Удалить сотрудника
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={handleSaveEditEmployee}
              className="px-6 py-2.5 bg-neutral-950 hover:bg-purple-500 text-white hover:text-neutral-950 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              Сохранить изменения
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
