"use client";

import React, { useMemo, useState } from 'react';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import {
  Phone,
  User,
  Clock,
  AlertCircle,
  Plus,
  Briefcase,
  MessageCircle,
  Send,
} from 'lucide-react';
import type { Agent, CRMTask, Lead, Property } from '../types';
import {
  PIPELINE_COLUMNS,
  CanonicalLeadStage,
  columnToStatusAndStage,
  getStageTitle,
  normalizeLeadColumn,
} from '../lib/leadPipeline';
import ClientDrawer, { type DrawerFocusSection } from './ClientDrawer';
import { notifySuccess } from '../lib/toast';

interface LeadKanbanBoardProps {
  leads: Lead[];
  agentsList: Agent[];
  onUpdateLeads: (leads: Lead[]) => void;
  loggedInAgent?: Agent | null;
  tasksList?: CRMTask[];
  propertiesList?: Property[];
  onCreateTask?: (task: CRMTask) => void;
  onToggleTaskStatus?: (taskId: string) => void;
  onCreateDeal?: (lead: Lead) => void;
  onOpenKufarTab?: () => void;
}

export default function LeadKanbanBoard({
  leads,
  agentsList,
  onUpdateLeads,
  loggedInAgent,
  tasksList = [],
  propertiesList = [],
  onCreateTask,
  onToggleTaskStatus,
  onCreateDeal,
  onOpenKufarTab,
}: LeadKanbanBoardProps) {
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [drawerSection, setDrawerSection] = useState<DrawerFocusSection>('overview');

  const drawerLead = useMemo(
    () => (drawerLeadId ? leads.find((l) => l.id === drawerLeadId) || null : null),
    [leads, drawerLeadId]
  );

  const openDrawer = (leadId: string, section: DrawerFocusSection = 'overview') => {
    setDrawerSection(section);
    setDrawerLeadId(leadId);
  };

  const handleUpdateSingleLead = (updatedLead: Lead) => {
    onUpdateLeads(leads.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
  };

  const handleMoveLeadToColumn = (leadId: string, targetCol: CanonicalLeadStage) => {
    const targetLead = leads.find((l) => l.id === leadId);
    if (!targetLead) return;
    if (normalizeLeadColumn(targetLead) === targetCol) return;

    const { stage, status } = columnToStatusAndStage(targetCol);
    const title = getStageTitle(targetCol);
    const historyItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: `Этап изменён на «${title}»`,
      author: loggedInAgent?.name || 'CRM',
    };

    const updated = leads.map((l) =>
      l.id === leadId
        ? {
            ...l,
            stage,
            status,
            lastContactedAt: new Date().toISOString(),
            history: [historyItem, ...(l.history || [])],
          }
        : l
    );

    onUpdateLeads(updated);
    notifySuccess(`Клиент «${targetLead.name}» перемещён в «${title}»`);
  };

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }
    handleMoveLeadToColumn(draggableId, destination.droppableId as CanonicalLeadStage);
  };

  const getInactiveDays = (lastContact?: string) => {
    if (!lastContact) return 0;
    const diff = Date.now() - new Date(lastContact).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <>
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3.5 overflow-x-auto pb-6 pt-2 min-h-[560px] custom-scrollbar">
          {PIPELINE_COLUMNS.map((col) => {
            const stageLeads = leads.filter((l) => normalizeLeadColumn(l) === col.id);

            return (
              <div
                key={col.id}
                className={`flex flex-col w-72 shrink-0 bg-stone-100/80 rounded-2xl border border-stone-200 border-t-4 ${col.headerAccent}`}
              >
                {/* Column Header */}
                <div className="p-3 border-b border-stone-200 flex items-center justify-between bg-white rounded-t-xl">
                  <div className="flex items-center gap-2">
                    <div className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                    <span className="text-[11px] font-black uppercase tracking-wider text-neutral-900">
                      {col.title}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-black text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md border border-stone-200">
                    {stageLeads.length}
                  </span>
                </div>

                {/* Droppable Column Body */}
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 overflow-y-auto p-2.5 space-y-2.5 custom-scrollbar transition-colors rounded-b-2xl ${
                        snapshot.isDraggingOver ? 'bg-purple-50/70' : ''
                      }`}
                    >
                      {stageLeads.map((lead, index) => {
                        const inactiveDays = getInactiveDays(lead.lastContactedAt);
                        const isStale = lead.lastContactedAt ? inactiveDays >= 3 : false;

                        return (
                          <Draggable key={lead.id} draggableId={lead.id} index={index}>
                            {(dragProvided, dragSnapshot) => (
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                onClick={() => openDrawer(lead.id, 'overview')}
                                className={`bg-white border rounded-xl p-3 shadow-xs cursor-pointer transition-all group space-y-2 ${
                                  dragSnapshot.isDragging
                                    ? 'border-purple-500 shadow-xl ring-2 ring-purple-400/40 rotate-[0.5deg]'
                                    : 'border-stone-200 hover:border-purple-400 hover:shadow-md'
                                }`}
                              >
                                <div className="flex justify-between items-start gap-1.5">
                                  <h4 className="text-xs font-extrabold text-neutral-900 group-hover:text-purple-700 transition-colors line-clamp-1">
                                    {lead.name || 'Клиент'}
                                  </h4>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {lead.priority === 'urgent' && (
                                      <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500 text-white">
                                        🔥 Срочно
                                      </span>
                                    )}
                                    {isStale && (
                                      <span title="Нет контакта более 3 дней">
                                        <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <p className="text-[11px] font-mono font-bold text-purple-800 flex items-center gap-1.5">
                                    <Phone className="w-3 h-3 text-purple-500 shrink-0" />
                                    <span className="truncate">{lead.phone}</span>
                                  </p>
                                  <p className="text-[11px] text-stone-600 font-medium line-clamp-2 leading-snug">
                                    {lead.typeOrPrice || 'Запрос не указан'}
                                  </p>
                                </div>

                                {lead.nextContactDate && (
                                  <div className="px-2 py-1 bg-indigo-50 border border-indigo-100 rounded-lg flex items-center gap-1.5">
                                    <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                                    <span className="text-[10px] font-bold text-indigo-800 truncate">
                                      {lead.nextContactDate}
                                      {lead.nextContactTask ? ` · ${lead.nextContactTask}` : ''}
                                    </span>
                                  </div>
                                )}

                                {/* Quick Action Buttons directly on Kanban Card */}
                                <div className="pt-2 border-t border-stone-100 grid grid-cols-3 gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openDrawer(lead.id, 'tasks');
                                    }}
                                    className="px-1.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[9px] font-extrabold flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                                    title="Поставить задачу клиенту"
                                  >
                                    <Plus className="w-2.5 h-2.5" />
                                    <span>Задача</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onCreateDeal) {
                                        onCreateDeal(lead);
                                      } else {
                                        handleMoveLeadToColumn(lead.id, 'contract');
                                      }
                                    }}
                                    className="px-1.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-[9px] font-extrabold flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                                    title="Создать сделку"
                                  >
                                    <Briefcase className="w-2.5 h-2.5" />
                                    <span>+ Сделка</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openDrawer(lead.id, 'messenger');
                                    }}
                                    className="px-1.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[9px] font-extrabold flex items-center justify-center gap-0.5 transition-colors cursor-pointer"
                                    title="Написать в мессенджер (Kufar, WhatsApp, Telegram)"
                                  >
                                    <MessageCircle className="w-2.5 h-2.5" />
                                    <span>Чат</span>
                                  </button>
                                </div>

                                <div className="pt-1 flex items-center justify-between text-[10px] text-stone-400">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <User className="w-3 h-3 shrink-0" />
                                    <span className="font-bold truncate max-w-[130px]">
                                      {lead.assignedAgentName || 'Не назначен'}
                                    </span>
                                  </div>
                                  <span className="font-mono text-[9px]">{lead.formName ? lead.formName.slice(0, 12) : ''}</span>
                                </div>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}

                      {stageLeads.length === 0 && (
                        <div className="h-28 border-2 border-dashed border-stone-300/70 rounded-xl flex items-center justify-center text-center p-3">
                          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                            Перетащите карточку сюда
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      <ClientDrawer
        lead={drawerLead}
        onClose={() => setDrawerLeadId(null)}
        agentsList={agentsList}
        tasksList={tasksList}
        propertiesList={propertiesList}
        loggedInAgent={loggedInAgent}
        initialSection={drawerSection}
        onUpdateLead={handleUpdateSingleLead}
        onCreateTask={onCreateTask}
        onToggleTaskStatus={onToggleTaskStatus}
        onCreateDeal={onCreateDeal}
        onOpenKufarTab={onOpenKufarTab}
      />
    </>
  );
}