'use client';

import React from 'react';
import { AlertCircle, ChevronRight, MessageSquare, X } from 'lucide-react';

export interface SmsTemplateItem {
  id: string;
  label: string;
  text: string;
}

export interface SmsModalState {
  isOpen: boolean;
  phone: string;
  clientName: string;
  objectInfo: string;
}

interface SmsTemplateModalProps {
  smsModal: SmsModalState;
  smsTemplates: SmsTemplateItem[];
  getSubstitutedText: (templateText: string, clientName: string, objectInfo: string) => string;
  onSendSms: (phone: string, text: string) => void;
  onClose: () => void;
}

export function SmsTemplateModal({
  smsModal,
  smsTemplates,
  getSubstitutedText,
  onSendSms,
  onClose,
}: SmsTemplateModalProps) {
  if (!smsModal.isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-neutral-950/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-stone-200 animate-scale-in">
        <div className="bg-emerald-600 px-6 py-5 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider">Отправка сообщения</h3>
              <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest">
                {smsModal.phone}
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

        <div className="p-6 space-y-6">
          <div className="space-y-1.5">
            <span className="text-[10px] font-black uppercase text-neutral-400 tracking-widest block">
              Выберите шаблон
            </span>
            <div className="grid grid-cols-1 gap-2">
              {smsTemplates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => {
                    const text = getSubstitutedText(
                      template.text,
                      smsModal.clientName,
                      smsModal.objectInfo
                    );
                    onSendSms(smsModal.phone, text);
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl border border-stone-200 hover:border-emerald-500 hover:bg-emerald-50 transition-all group cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-neutral-800 group-hover:text-emerald-700">
                      {template.label}
                    </span>
                    <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-emerald-500" />
                  </div>
                  <p className="text-[10px] text-neutral-500 mt-1 line-clamp-2 italic font-medium">
                    {getSubstitutedText(template.text, smsModal.clientName, smsModal.objectInfo)}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200/50 space-y-2">
            <div className="flex items-center gap-2 text-stone-400">
              <AlertCircle className="w-3.5 h-3.5" />
              <span className="text-[9px] font-bold uppercase tracking-wider">Предпросмотр данных</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-[10px] font-bold">
              <div>
                <span className="text-neutral-400 uppercase block mb-0.5">Клиент:</span>
                <span className="text-neutral-800">{smsModal.clientName || '—'}</span>
              </div>
              <div>
                <span className="text-neutral-400 uppercase block mb-0.5">Объект:</span>
                <span className="text-neutral-800">{smsModal.objectInfo || '—'}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-neutral-800 transition-colors cursor-pointer"
          >
            Отмена
          </button>
        </div>
      </div>
    </div>
  );
}
