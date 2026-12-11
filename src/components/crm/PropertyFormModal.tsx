'use client';

import React from 'react';
import { X } from 'lucide-react';
import type { Agent, Property } from '../../types';

export interface PropertyFormState {
  mode: 'create' | 'edit';
  id?: string;
  title: string;
  type: Property['type'];
  address: string;
  district: string;
  rooms: string;
  area: string;
  floor: string;
  totalFloors: string;
  priceUSD: string;
  contractStatus: string;
  isPublished: boolean;
  photo: string;
  description: string;
}

interface PropertyFormModalProps {
  modal: PropertyFormState | null;
  setModal: React.Dispatch<React.SetStateAction<PropertyFormState | null>>;
  nbrbRate: number;
  propertiesList: Property[];
  setPropertiesList: (list: Property[]) => void;
  loggedInAgent: Agent | null;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export function PropertyFormModal({
  modal,
  setModal,
  nbrbRate,
  propertiesList,
  setPropertiesList,
  loggedInAgent,
  showCrmToast,
}: PropertyFormModalProps) {
  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-[135] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-stone-200 my-8">
        <div className="px-6 py-4 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-stone-900 uppercase tracking-tight">
              {modal.mode === 'create' ? 'Добавить объект в CRM' : 'Редактирование объекта'}
            </h3>
            <p className="text-[11px] text-stone-500">
              Заполните основные характеристики и статус договора
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="p-2 text-stone-400 hover:text-stone-800 rounded-xl hover:bg-stone-200/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">
                Название / Заголовок *
              </label>
              <input
                type="text"
                placeholder="Например: 2-комн. квартира у метро Грушевка"
                value={modal.title}
                onChange={(e) => setModal({ ...modal, title: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Тип объекта</label>
              <select
                value={modal.type}
                onChange={(e) => setModal({ ...modal, type: e.target.value as Property['type'] })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold outline-none cursor-pointer"
              >
                <option value="apartment">Квартира</option>
                <option value="house">Дом / Коттедж</option>
                <option value="commercial">Коммерция</option>
                <option value="plot">Участок</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">
                Цена (USD){' '}
                {modal.priceUSD
                  ? `≈ ${Math.round((parseFloat(modal.priceUSD) || 0) * nbrbRate).toLocaleString('ru-RU')} BYN`
                  : ''}
              </label>
              <input
                type="number"
                value={modal.priceUSD}
                onChange={(e) => setModal({ ...modal, priceUSD: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Адрес *</label>
              <input
                type="text"
                value={modal.address}
                onChange={(e) => setModal({ ...modal, address: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Район</label>
              <input
                type="text"
                placeholder="Московский"
                value={modal.district}
                onChange={(e) => setModal({ ...modal, district: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Площадь (м²)</label>
              <input
                type="number"
                value={modal.area}
                onChange={(e) => setModal({ ...modal, area: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Комнат</label>
              <input
                type="number"
                value={modal.rooms}
                onChange={(e) => setModal({ ...modal, rooms: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-stone-500">Этаж</label>
                <input
                  type="number"
                  value={modal.floor}
                  onChange={(e) => setModal({ ...modal, floor: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none focus:bg-white focus:border-[#8B5CF6]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-stone-500">Этажей</label>
                <input
                  type="number"
                  value={modal.totalFloors}
                  onChange={(e) => setModal({ ...modal, totalFloors: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold outline-none focus:bg-white focus:border-[#8B5CF6]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Статус договора</label>
              <select
                value={modal.contractStatus}
                onChange={(e) => setModal({ ...modal, contractStatus: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-semibold outline-none cursor-pointer"
              >
                <option value="draft">Без договора (Черновик)</option>
                <option value="signed">Договор подписан</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer select-none bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 w-full">
                <input
                  type="checkbox"
                  checked={modal.isPublished}
                  onChange={(e) => setModal({ ...modal, isPublished: e.target.checked })}
                  className="w-4 h-4 text-[#8B5CF6] rounded border-stone-300"
                />
                <span className="font-bold text-stone-800">Опубликовать в каталоге</span>
              </label>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Ссылка на фото</label>
              <input
                type="text"
                value={modal.photo}
                onChange={(e) => setModal({ ...modal, photo: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium outline-none focus:bg-white focus:border-[#8B5CF6]"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-[10px] font-bold uppercase text-stone-500">Описание</label>
              <textarea
                rows={3}
                value={modal.description}
                onChange={(e) => setModal({ ...modal, description: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium outline-none focus:bg-white focus:border-[#8B5CF6] resize-none"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setModal(null)}
            className="px-4 py-2 text-xs font-bold text-stone-500 hover:text-stone-900 cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => {
              if (!modal.title.trim() || !modal.address.trim()) {
                showCrmToast('Заполните название и адрес объекта', 'error');
                return;
              }
              const priceUSD = parseFloat(modal.priceUSD) || 0;
              const priceBYN = Math.round(priceUSD * (nbrbRate || 3.27));
              const area = parseFloat(modal.area) || 0;
              const rooms = modal.rooms ? parseInt(modal.rooms, 10) : undefined;
              const floor = modal.floor ? parseInt(modal.floor, 10) : undefined;
              const totalFloors = modal.totalFloors ? parseInt(modal.totalFloors, 10) : undefined;
              const photoUrl = modal.photo.trim() || '/photo/hero-apartment.jpg';

              if (modal.mode === 'edit' && modal.id) {
                const updated = propertiesList.map((p) =>
                  p.id === modal.id
                    ? {
                        ...p,
                        title: modal.title.trim(),
                        type: modal.type,
                        address: modal.address.trim(),
                        district: modal.district.trim() || p.district,
                        rooms,
                        area,
                        floor,
                        totalFloors,
                        priceUSD,
                        priceBYN,
                        contractStatus: modal.contractStatus,
                        isPublished: modal.isPublished,
                        isClosedBase: !modal.isPublished,
                        photo: photoUrl,
                        image: photoUrl,
                        description: modal.description.trim(),
                      }
                    : p
                );
                setPropertiesList(updated);
                showCrmToast(`Объект «${modal.title.trim()}» обновлён`, 'success');
              } else {
                const newProp: Property = {
                  id: `prop-${Date.now()}`,
                  title: modal.title.trim(),
                  type: modal.type,
                  address: modal.address.trim(),
                  district: modal.district.trim() || undefined,
                  rooms,
                  area,
                  floor,
                  totalFloors,
                  priceUSD,
                  priceBYN,
                  photo: photoUrl,
                  image: photoUrl,
                  features: [],
                  assignedAgentId: loggedInAgent?.id,
                  assignedAgentName: loggedInAgent?.name,
                  agentName: loggedInAgent?.name,
                  agentPhone: loggedInAgent?.phone,
                  contractStatus: modal.contractStatus,
                  isPublished: modal.isPublished,
                  isClosedBase: !modal.isPublished,
                  crmOnly: !modal.isPublished,
                  description: modal.description.trim(),
                };
                setPropertiesList([newProp, ...propertiesList]);
                showCrmToast(`Объект «${newProp.title}» добавлен в CRM`, 'success');
              }
              setModal(null);
            }}
            className="px-5 py-2.5 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            {modal.mode === 'create' ? 'Создать объект' : 'Сохранить изменения'}
          </button>
        </div>
      </div>
    </div>
  );
}
