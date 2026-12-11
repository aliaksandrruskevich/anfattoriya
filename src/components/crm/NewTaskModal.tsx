'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Agent, Buyer, CRMTask, Lead } from '../../types';

interface NewTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  buyersList: Buyer[];
  leads: Lead[];
  loggedInAgent: Agent | null;
  onCreateTask: (task: CRMTask) => void;
  showCrmToast: (message: string, variant?: 'success' | 'info' | 'error') => void;
}

export function NewTaskModal({
  isOpen,
  onClose,
  buyersList,
  leads,
  loggedInAgent,
  onCreateTask,
  showCrmToast,
}: NewTaskModalProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDeadline, setNewTaskDeadline] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [newTaskClientId, setNewTaskClientId] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-stone-200">
        <div className="bg-neutral-900 px-6 py-5 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-500 rounded-xl flex items-center justify-center text-white">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider">Новая задача</h3>
              <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest">
                Планировщик CRM
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase text-neutral-500 tracking-widest block ml-1">
              Что нужно сделать?
            </label>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Напр. Перезвонить покупателю по квартире на Немиге"
              className="w-full bg-stone-50 border border-stone-200 text-neutral-900 rounded-xl px-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/15 focus:border-purple-500 outline-none font-medium"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-neutral-500 tracking-widest block ml-1">
                Дедлайн
              </label>
              <input
                type="datetime-local"
                value={newTaskDeadline}
                onChange={(e) => setNewTaskDeadline(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 text-neutral-900 rounded-xl px-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/15 focus:border-purple-500 outline-none font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase text-neutral-500 tracking-widest block ml-1">
                Приоритет
              </label>
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full bg-stone-50 border border-stone-200 text-neutral-900 rounded-xl px-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/15 focus:border-purple-500 outline-none font-medium cursor-pointer"
              >
                <option value="low">Низкий</option>
                <option value="medium">Средний</option>
                <option value="high">Высокий</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black uppercase text-neutral-500 tracking-widest block ml-1">
              Связать с клиентом
            </label>
            <select
              value={newTaskClientId}
              onChange={(e) => setNewTaskClientId(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 text-neutral-900 rounded-xl px-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/15 focus:border-purple-500 outline-none font-medium cursor-pointer"
            >
              <option value="">Без привязки</option>
              <optgroup label="Покупатели">
                {buyersList.map((b) => (
                  <option key={b.id} value={b.id}>
                    [Пок] {b.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Заявки (Лиды)">
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    [Лид] {l.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="pt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 text-xs font-bold text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={() => {
                if (!newTaskTitle.trim()) {
                  showCrmToast('Укажите текст задачи', 'error');
                  return;
                }
                const effectiveDeadline =
                  newTaskDeadline || new Date(Date.now() + 86400000).toISOString().slice(0, 16);
                const client =
                  buyersList.find((b) => b.id === newTaskClientId) ||
                  leads.find((l) => l.id === newTaskClientId);
                const task: CRMTask = {
                  id: `task-${Date.now()}`,
                  title: newTaskTitle.trim(),
                  deadline: effectiveDeadline,
                  priority: newTaskPriority,
                  status: 'pending',
                  agentId: loggedInAgent?.id || 'admin',
                  assignedAgentName: loggedInAgent?.name,
                  createdAt: new Date().toISOString(),
                  clientId: newTaskClientId || undefined,
                  clientName: client?.name,
                };
                onCreateTask(task);
                setNewTaskTitle('');
                setNewTaskDeadline('');
                setNewTaskPriority('medium');
                setNewTaskClientId('');
                onClose();
                showCrmToast('Задача добавлена в планер', 'success');
              }}
              className="flex-1 py-3.5 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-black text-xs rounded-xl transition-all uppercase tracking-widest shadow-md cursor-pointer"
            >
              Создать задачу
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
