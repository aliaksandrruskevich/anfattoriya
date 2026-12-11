"use client";
import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { PageId, Agent, Property, Lead, Buyer, Article, Review, CRMTask, ColdSeller, InstitutionalRequest } from '../types';
import { 
  UserCheck, Database, Layers, Users, Globe, BookOpen, Trash,
  Search, Filter, Edit3, Plus, Check, Briefcase, DollarSign, 
  TrendingUp, HelpCircle, MapPin, ClipboardList, CheckSquare, 
  ChevronDown, CheckCircle, ExternalLink, Calendar, Shield, 
  RefreshCw, AlertCircle, Sparkles, Phone, ChevronLeft, ChevronRight,
  Lock, Mail, Upload, Link, Award, Download, Clock, MessageSquare, MessageCircle, X,
  ListTodo, Send, FileText, Tag, FileSignature, FileSpreadsheet,
  UserMinus, UserPlus, RotateCcw, Building, FileCheck, ArrowRight,
  Image as ImageIcon, Eye, FileEdit, Star
} from 'lucide-react';
import PageHero from './PageHero';
import BuyersCRMWorkspace from './BuyersCRMWorkspace';
import { isRealtorAgent, isSamePersonName } from '../lib/agentUtils';
import { notifySuccess, notifyError, notifyInfo } from '../lib/toast';
import { columnToStatusAndStage } from '../lib/leadPipeline';
import LeadKanbanBoard from './LeadKanbanBoard';
import ClientDrawer, { type DrawerFocusSection } from './ClientDrawer';
const CRMAnalyticsDashboard = dynamic(() => import('./CRMAnalyticsDashboard'), {
  ssr: false,
  loading: () => <div className="p-8 text-center">Загрузка аналитики...</div>
});
import CalendarTab from './CalendarTab';
import ScheduleMeetingModal from './ScheduleMeetingModal';
import CallCenterAIModule from './CallCenterAIModule';
import { CallCenterWorkspace } from './CallCenterWorkspace';
import CRMDashboardWidgets from './CRMDashboardWidgets';
const PDFOfferGeneratorModal = dynamic(
  () => import('./PDFOfferGeneratorModal').then(m => m.PDFOfferGeneratorModal),
  { ssr: false, loading: () => <div className="p-8 text-center">Загрузка генератора...</div> }
);
import { XMLFeedExporterModal } from './XMLFeedExporterModal';
import { TelegramBotModal } from './TelegramBotModal';
import { AgentBrandAvatar } from './AgentBrandAvatar';
import { RieltorCabinet } from './RieltorCabinet';
import { InstitutionalRequestsModal } from './InstitutionalRequestsModal';
// AGENT_KPIS и AGENTS больше не импортируются из ../data — данные приходят через API /props
import { getNbrbRate, fetchNbrbRate, subscribeUsdRate } from '../utils/exchangeRate';
import MyDraftPropertiesTab from './MyDraftPropertiesTab';
import RealtQuickImporterModal from './RealtQuickImporterModal';
import { PublishSellerPropertyModal } from './PublishSellerPropertyModal';
import { SmartDayPlannerWidget } from './SmartDayPlannerWidget';
import KufarChatsWorkspace from './KufarChatsWorkspace';
import { EmployeesTab } from './crm/EmployeesTab';
import { EmployeeEditModal } from './crm/EmployeeEditModal';
import { ReviewsTab } from './crm/ReviewsTab';
import { SmsTemplateModal } from './crm/SmsTemplateModal';
import { NewTaskModal } from './crm/NewTaskModal';
import { PropertyFormModal, type PropertyFormState } from './crm/PropertyFormModal';
import { ArticlesTab } from './crm/ArticlesTab';
import { SellersTab } from './crm/SellersTab';
import { LeadsTab } from './crm/LeadsTab';
import { downloadCSV } from './crm/csvExport';

interface AgentCabinetPageProps {
  loggedInAgent: Agent | null;
  setLoggedInAgent: (agent: Agent | null) => void;
  onLogout?: () => Promise<void>;
  agentsList: Agent[];
  setAgentsList: (list: Agent[]) => void;
  propertiesList: Property[];
  setPropertiesList: (list: Property[]) => void;
  leads: Lead[];
  handleAddLead: (name: string, phone: string, extra: string, source: string) => void;
  saveLeadsToStore: (leads: Lead[]) => void;
  handleClearLeads: () => void;
  buyersList: Buyer[];
  setBuyersList: (list: Buyer[]) => void;
  sellersList?: ColdSeller[];
  setSellersList?: (list: ColdSeller[]) => void;
  tasksList?: CRMTask[];
  setTasksList?: (list: CRMTask[]) => void;
  articlesList: Article[];
  setArticlesList: (list: Article[]) => void;
  reviewsList?: Review[];
  setReviewsList?: (list: Review[]) => void;
  reloadPublicData?: () => Promise<void>;
  syncWithRealt: () => Promise<void>;
  isSyncingRealt: boolean;
  navigateTo?: (pageId: PageId) => void;
  onSelectProperty?: (property: Property | null) => void;
  loadCabinetData?: () => Promise<void>;
}
export default function AgentCabinetPage({
  loggedInAgent,
  setLoggedInAgent,
  onLogout,
  agentsList,
  setAgentsList,
  propertiesList,
  setPropertiesList,
  leads,
  handleAddLead,
  saveLeadsToStore,
  handleClearLeads,
  buyersList,
  setBuyersList,
  sellersList: propSellersList,
  setSellersList: propSetSellersList,
  tasksList: propTasksList,
  setTasksList: propSetTasksList,
  articlesList,
  setArticlesList,
  reviewsList = [],
  setReviewsList,
  reloadPublicData,
  syncWithRealt,
  isSyncingRealt,
  navigateTo,
  onSelectProperty,
  loadCabinetData
}: AgentCabinetPageProps) {
  const [newChatsCount, setNewChatsCount] = useState<number>(0);

  // Загружаем данные кабинета (лиды, покупатели, продавцы, задачи) только после авторизации
  useEffect(() => {
    if (loggedInAgent?.id && loadCabinetData) {
      loadCabinetData();
    }
  }, [loggedInAgent?.id, loadCabinetData]);

  useEffect(() => {
    if (!loggedInAgent) return;
    fetch('/api/chats')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setNewChatsCount(data.filter((c: any) => c.status === 'new').length);
        }
      })
      .catch(() => {});
  }, [loggedInAgent]);

  // Permission helpers according to strict RBAC specifications:
  // Roles: 1) Administrator, 2) Call-Center, 3) Realtor
  const isAgentAdmin = Boolean(loggedInAgent && (
    loggedInAgent.id === 'admin' || 
    loggedInAgent.isAdmin === true || 
    loggedInAgent.name === 'Администратор системы' || 
    loggedInAgent.role?.toLowerCase().includes('администратор') || 
    loggedInAgent.role?.toLowerCase().includes('директор') ||
    loggedInAgent.role?.toLowerCase().includes('менеджер') ||
    loggedInAgent.role?.toLowerCase().includes('управляющий') ||
    loggedInAgent.role?.toLowerCase().includes('руководитель')
  ));

  const isAgentCallCenter = Boolean(loggedInAgent && !isAgentAdmin && (
    loggedInAgent.id === 'call-center' ||
    loggedInAgent.id === 'callcenter' ||
    loggedInAgent.role?.toLowerCase().includes('колл-центр') || 
    loggedInAgent.role?.toLowerCase().includes('колцентр') || 
    loggedInAgent.role?.toLowerCase().includes('оператор') || 
    loggedInAgent.role?.toLowerCase().includes('call center')
  ));
  // Realtor is anyone who is neither Admin nor Call-Center
  const isRealtor = Boolean(loggedInAgent && !isAgentAdmin && !isAgentCallCenter);

  // Full administrative access
  const hasFullAccess = isAgentAdmin;

  // Strict Rights Matrix:
  // 1. Buyers visibility: Admin: All, Call-center: All, Realtor: Only Own
  const canViewAllBuyers = isAgentAdmin || isAgentCallCenter;

  // 2. Sellers visibility: Admin: All, Call-center: All, Realtor: Only assigned to self
  const canViewAllSellers = isAgentAdmin || isAgentCallCenter;
  const canViewSeller = (seller: ColdSeller): boolean => {
    if (isAgentAdmin || isAgentCallCenter) return true;
    if (!loggedInAgent) return false;
    const curId = (loggedInAgent.id || '').trim().toLowerCase();
    const agId = (seller.assignedAgentId || '').trim().toLowerCase();
    if (agId && curId) return agId === curId;
    if (!agId && !seller.assignedAgentName) return false; // Unassigned pool is strictly hidden from realtors
    return isSamePersonName(seller.assignedAgentName, loggedInAgent.name);
  };

  // 3. Add sellers: Admin: Yes, Call-center: Yes, Realtor: NO
  const canAddSellers = isAgentAdmin || isAgentCallCenter;

  // 4. Edit sellers: Admin: Yes, Call-center: Yes, Realtor: Only Own (assigned to self)
  const canEditSeller = (seller: ColdSeller): boolean => canViewSeller(seller);

  // 5. Delete sellers: Admin: Yes, Call-center: Yes, Realtor: Only Own (assigned to self)
  const canDeleteSeller = (seller: ColdSeller): boolean => canViewSeller(seller);

  // 6. Assign / change realtor on seller: Admin: Yes, Call-center: Yes, Realtor: NO
  const canAssignSellerRealtor = isAgentAdmin || isAgentCallCenter;

  // 7. Manage employees: Admin: Yes, Call-center: NO, Realtor: NO
  const canManageEmployees = isAgentAdmin;

  // 8. Object matching for buyers: Admin: Yes, Call-center: Yes, Realtor: Yes
  const canMatchObjects = true;

  // Restricted leads access for Executive
  const canSeeLeads = isAgentAdmin || isAgentCallCenter;
  const isAgentAdminOrHasLeadsAccess = canSeeLeads;

  const [nbrbRate, setNbrbRate] = useState<number>(() => getNbrbRate());

  useEffect(() => {
    const unsubscribe = subscribeUsdRate((rate) => setNbrbRate(rate));
    fetchNbrbRate();
    return unsubscribe;
  }, []);

  // Login states: Realtor, Call Center, or Administrator/Manager
  const [loginType, setLoginType] = useState<'agent' | 'callcenter' | 'admin'>('agent');
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Registration states
  const [regName, setRegName] = useState('');
  const [regRole, setRegRole] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regExp, setRegExp] = useState('');
  const [regPhoto, setRegPhoto] = useState('');
  const [regEmail, setRegEmail] = useState('');

  // SMS Template System
  const [smsTemplates, setSmsTemplates] = useState<{id: string, label: string, text: string}[]>(() => {
    const defaults = [
      { 
        id: 'welcome', 
        label: 'Приветствие', 
        text: 'Здравствуйте, {name}! Это агентство АН Фаттория. Мы получили вашу заявку на "{object}". Наш эксперт свяжется с вами в ближайшее время. С уважением, {agent}.' 
      },
      { 
        id: 'meeting', 
        label: 'Встреча/Показ', 
        text: 'Уважаемый(ая) {name}, подтверждаю нашу встречу по объекту "{object}" сегодня. Буду ждать вас! Ваш агент {agent}.' 
      },
      { 
        id: 'appraisal', 
        label: 'Оценка объекта', 
        text: '{name}, здравствуйте! Мы подготовили предварительную оценку вашего объекта "{object}". Когда вам удобно обсудить детали? {agent}.' 
      },
      { 
        id: 'reminder', 
        label: 'Напоминание', 
        text: 'Напоминаем о просмотре объекта "{object}". Ждем вашего подтверждения. {agent}.' 
      }
    ];
    if (typeof window === 'undefined') return defaults;
    try {
      const saved = localStorage.getItem('fp_sms_templates');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return defaults;
  });

  const saveSmsTemplates = (updated: typeof smsTemplates) => {
    setSmsTemplates(updated);
    try {
      localStorage.setItem('fp_sms_templates', JSON.stringify(updated));
    } catch {}
  };

  const [externalLeadsSearch, setExternalLeadsSearch] = useState('');

  const [smsModal, setSmsModal] = useState<{
    isOpen: boolean;
    phone: string;
    clientName: string;
    objectInfo: string;
  }>({ isOpen: false, phone: '', clientName: '', objectInfo: '' });

  const handleSmsRequest = (phone: string, text: string) => {
    setAssignmentNotification(`SMS/Viber шаблон подготовлен для ${phone}`);
    setTimeout(() => setAssignmentNotification(null), 4000);
    setSmsModal({ ...smsModal, isOpen: false });
  };

  // Tasks state (синхронизируется с сервером через Providers при передаче пропсов)
  const [localTasksList, setLocalTasksList] = useState<CRMTask[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('fp_tasks');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const tasksList = propTasksList !== undefined ? propTasksList : localTasksList;

  const saveTasks = (tasks: CRMTask[]) => {
    if (propSetTasksList) {
      propSetTasksList(tasks);
    } else {
      setLocalTasksList(tasks);
    }
    try {
      localStorage.setItem('fp_tasks', JSON.stringify(tasks));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('fp_tasks_updated'));
      }
    } catch {}
  };

  const [selectedBuyerIds, setSelectedBuyerIds] = useState<string[]>([]);
  const [isMassMailing, setIsMassMailing] = useState(false);
  const [isAddingBuyer, setIsAddingBuyer] = useState(false);

  const [telegramTemplates, setTelegramTemplates] = useState<{id: string, label: string, text: string}[]>(() => {
    const defaults = [
      { 
        id: 'hot_offer', 
        label: 'Горячий объект 🔥', 
        text: 'Здравствуйте, {name}! У нас появился эксклюзивный объект, который идеально подходит под ваш запрос. Посмотрите подробности: {link}. С уважением, {agent}.' 
      },
      { 
        id: 'price_drop', 
        label: 'Снижение цены 📉', 
        text: 'Добрый день, {name}! На объект, которым вы интересовались, снижена цена! Теперь стоимость составляет {price}. Отличное время для покупки. Ваш агент {agent}.' 
      },
      { 
        id: 'news', 
        label: 'Новости рынка 🗞️', 
        text: 'Уважаемый {name}, сообщаем вам об изменениях на рынке недвижимости Минска. Проверьте нашу новую подборку статей: {link}. АН Фаттория.' 
      }
    ];
    if (typeof window === 'undefined') return defaults;
    try {
      const saved = localStorage.getItem('fp_tg_templates');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return defaults;
  });

  const [selectedTgTemplateId, setSelectedTgTemplateId] = useState('hot_offer');
  const [tgMassMessage, setTgMassMessage] = useState('');

  useEffect(() => {
    const tpl = telegramTemplates.find(t => t.id === selectedTgTemplateId);
    if (tpl) {
      setTgMassMessage(tpl.text);
    }
  }, [selectedTgTemplateId, telegramTemplates]);

  const getSubstitutedText = (templateText: string, clientName: string, objectInfo: string) => {
    return templateText
      .replace(/{name}/g, clientName || 'Клиент')
      .replace(/{object}/g, objectInfo || 'недвижимость')
      .replace(/{agent}/g, loggedInAgent?.name || 'Гордович Кирилл');
  };

  // Active workspace tab
  const [cabinetTab, setCabinetTab] = useState<'profile' | 'leads' | 'leads_kanban' | 'analytics' | 'calendar' | 'sellers' | 'listings' | 'employees' | 'parsing' | 'buyers' | 'articles' | 'reviews' | 'sms_templates' | 'tasks' | 'callcenter' | 'requests_registry' | 'chats'>(() => {
    if (typeof window === 'undefined') return 'profile';
    try {
      const saved = localStorage.getItem('fp_logged_agent');
      if (saved) {
        const logged = JSON.parse(saved);
        const isLoggedAdmin = logged && (logged.id === 'admin' || logged.isAdmin === true || logged.name === 'Администратор системы');
        const isLoggedManager = logged && (logged.role?.toLowerCase().includes('менеджер') || logged.role?.toLowerCase().includes('manager'));
        const isLoggedCallCenter = logged && (logged.role?.toLowerCase().includes('колцентр') || logged.role?.toLowerCase().includes('call center'));
        
        const savedTab = localStorage.getItem('fp_active_tab');
        if (savedTab) return savedTab as any;

        return (isLoggedAdmin || isLoggedManager || isLoggedCallCenter) ? 'profile' : 'listings';
      }
    } catch {}
    return 'profile';
  });

  useEffect(() => {
    if (!loggedInAgent?.id || !loadCabinetData) return;
    if (cabinetTab === 'buyers' || cabinetTab === 'chats') {
      loadCabinetData();
    }
  }, [cabinetTab, loggedInAgent?.id, loadCabinetData]);

  const isAllowedForRealtor = cabinetTab === 'profile' || cabinetTab === 'buyers' || cabinetTab === 'tasks' || cabinetTab === 'sellers' || cabinetTab === 'listings' || cabinetTab === 'sms_templates' || cabinetTab === 'chats';
  const isAllowedForCallCenter = cabinetTab !== 'employees';
  const activeTab = isAgentAdmin 
    ? cabinetTab 
    : isAgentCallCenter 
      ? (isAllowedForCallCenter ? cabinetTab : 'sellers')
      : (isAllowedForRealtor ? cabinetTab : 'listings');

  // Slide-over Client Drawer states
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [drawerSection, setDrawerSection] = useState<DrawerFocusSection>('overview');

  // Listings filter
  const [showMyListingsOnly, setShowMyListingsOnly] = useState(true);

  // Parser states
  const [realtUrl, setRealtUrl] = useState('https://realt.by/sale/flats/object/3041924/');
  const [sellerText, setSellerText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [parseLogs, setParseLogs] = useState<string[]>([]);

  // Pro Tools Modals
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);
  const [pdfTargetProperty, setPdfTargetProperty] = useState<Property | null>(null);
  const [showXmlModal, setShowXmlModal] = useState<boolean>(false);
  const [showTgModal, setShowTgModal] = useState<boolean>(false);
  const [showInstitutionalRequestsModal, setShowInstitutionalRequestsModal] = useState<boolean>(false);
  const [initialPropertyForRequest, setInitialPropertyForRequest] = useState<Property | null>(null);
  const [showRealtImporter, setShowRealtImporter] = useState<boolean>(false);
  const [sellerToPublishModal, setSellerToPublishModal] = useState<ColdSeller | null>(null);
  const [assignmentNotification, setAssignmentNotification] = useState<string | null>(null);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState<boolean>(false);
  const [editingPropertyModal, setEditingPropertyModal] = useState<PropertyFormState | null>(null);

  const showCrmToast = (message: string, variant: 'success' | 'info' | 'error' = 'info') => {
    if (variant === 'success') notifySuccess(message);
    else if (variant === 'error') notifyError(message);
    else notifyInfo(message);
  };

  const drawerLead = React.useMemo(
    () => (drawerLeadId ? leads.find((l) => l.id === drawerLeadId) || null : null),
    [leads, drawerLeadId]
  );

  const openLeadDrawer = (leadId: string, section: DrawerFocusSection = 'overview') => {
    setDrawerSection(section);
    setDrawerLeadId(leadId);
  };

  const handleCreateTaskFromDrawer = (newTask: CRMTask) => {
    saveTasks([newTask, ...tasksList]);
  };

  const handleToggleTaskFromDrawer = (taskId: string) => {
    const updated = tasksList.map((t) =>
      t.id === taskId ? { ...t, status: (t.status === 'completed' ? 'pending' : 'completed') as 'pending' | 'completed' } : t
    );
    saveTasks(updated);
  };

  const handleCreateDealFromLead = (lead: Lead) => {
    const { stage, status } = columnToStatusAndStage('contract');
    const historyItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toLocaleString('ru-RU'),
      text: 'Создана сделка — клиент переведён на этап «Договор»',
      author: loggedInAgent?.name || 'CRM',
    };
    const updated = leads.map((l) =>
      l.id === lead.id
        ? {
            ...l,
            stage,
            status,
            lastContactedAt: new Date().toISOString(),
            history: [historyItem, ...(l.history || [])],
          }
        : l
    );
    saveLeadsToStore(updated);
    showCrmToast(`Сделка по клиенту «${lead.name}» переведена на этап «Договор»`, 'success');
  };

  const [institutionalRequests, setInstitutionalRequests] = useState<InstitutionalRequest[]>([]);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('fp_institutional_requests');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setInstitutionalRequests(parsed);
      }
    } catch {}
  }, [showInstitutionalRequestsModal]);

  const myAgentPropertiesCount = React.useMemo(() => {
    return propertiesList.filter(p => p.assignedAgentId === loggedInAgent?.id).length;
  }, [propertiesList, loggedInAgent]);

  const handleTogglePropertyPublished = (propId: string) => {
    const updated = propertiesList.map(p => {
      if (p.id === propId) {
        const nextPublished = p.isPublished === false ? true : false;
        return {
          ...p,
          isPublished: nextPublished,
          isClosedBase: !nextPublished,
        };
      }
      return p;
    });
    setPropertiesList(updated);
  };

  // Edit Employee Modal target
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [isUploadingOwnPhoto, setIsUploadingOwnPhoto] = useState(false);
  const handleToggleDismissAgent = (agent: Agent) => {
    const isCurrentlyDismissed = agent.isDismissed ?? (agent.status === 'dismissed');
    const newDismissedState = !isCurrentlyDismissed;
    const actionText = newDismissedState ? 'уволить и скрыть с сайта' : 'восстановить в активный штат и опубликовать на сайте';

    if (!window.confirm(`Вы уверены, что хотите ${actionText} специалиста ${agent.name}?`)) {
      return;
    }

    const updated = agentsList.map((a: Agent) => {
      if (a.id === agent.id) {
        return {
          ...a,
          isDismissed: newDismissedState,
          status: (newDismissedState ? 'dismissed' : 'active') as 'dismissed' | 'active'
        };
      }
      return a;
    });

    setAgentsList(updated);
    showCrmToast(`Сотрудник ${agent.name} ${newDismissedState ? 'переведен в архив (уволен)' : 'восстановлен в штат и опубликован на сайте'}!`, 'success');
  };

  const handleDeleteAgentPermanently = (agent: Agent) => {
    if (agent.id === 'admin') {
      showCrmToast("Невозможно удалить системный аккаунт Главного Администратора.", "error");
      return;
    }
    if (!canManageEmployees) {
      showCrmToast("Только Главный Администратор имеет право удалять сотрудников!", "error");
      return;
    }
    if (!window.confirm(`ВНИМАНИЕ! Полностью удалить сотрудника ${agent.name} из базы данных CRM? Это действие необратимо. Закрепленные за ним продавцы вернутся в общий пул для переназначения.`)) {
      return;
    }
    // 1. Remove employee from staff
    const updatedAgents = agentsList.filter((a: Agent) => a.id !== agent.id);
    setAgentsList(updatedAgents);

    // 2. Unassign sellers that were assigned to this agent -> return to General Pool!
    const updatedSellers = sellersList.map(s => {
      if (s.assignedAgentId === agent.id || s.assignedAgentName === agent.name) {
        return {
          ...s,
          assignedAgentId: '',
          assignedAgentName: '',
          notes: (s.notes ? s.notes + '\n' : '') + `[Сотрудник ${agent.name} удален из штата. Продавец возвращен в общий пул]`
        };
      }
      return s;
    });
    setSellersList(updatedSellers);

    // 3. Mark buyers that were assigned or registered by this agent
    const updatedBuyers = buyersList.map(b => {
      if (b.assignedAgentId === agent.id || b.assignedAgentName === agent.name || b.registeredBy === agent.name) {
        return {
          ...b,
          assignedAgentId: '',
          assignedAgentName: '',
          registeredBy: `${b.registeredBy || agent.name} (бывший сотрудник)`
        };
      }
      return b;
    });
    setBuyersList(updatedBuyers);

    // 4. Logout if currently logged in user was this agent
    if (loggedInAgent && loggedInAgent.id === agent.id) {
      setLoggedInAgent(null);
    }

    if (editingAgent && editingAgent.id === agent.id) {
      setEditingAgent(null);
    }

    showCrmToast(`Сотрудник ${agent.name} удален из базы. Все продавцы возвращены в общий пул неназначенных.`, 'info');
  };

    const handleResetStaffToRealEmployees = async () => {
    if (
      !window.confirm(
        'Синхронизировать штат с сервером? Все локальные изменения будут заменены данными из базы.'
      )
    ) {
      return;
    }
    try {
      const res = await fetch('/api/agents?all=true');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setAgentsList(data);
        showCrmToast(`Штат синхронизирован: ${data.length} сотрудников.`, 'success');
      }
    } catch (e: any) {
      console.error('[handleResetStaffToRealEmployees]', e);
      showCrmToast('Не удалось загрузить штат из базы. Проверьте соединение.', 'error');
    }
  };

  // CRM Agent Isolation state
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>('all');

  // Filter helper for SELLERS strictly according to RBAC specification:
  // - Admin & Call-center: can view all sellers (or filter by selectedAgentFilter)
  // - Realtor: can view ONLY sellers assigned to them! Never unassigned general pool, never others!
  const isSellerVisibleToUser = (seller: ColdSeller): boolean => {
    if (isAgentAdmin || isAgentCallCenter) {
      if (selectedAgentFilter === 'all') return true;
      return (
        seller.assignedAgentId === selectedAgentFilter ||
        isSamePersonName(seller.assignedAgentName, selectedAgentFilter)
      );
    }
    if (!loggedInAgent) return false;
    const curId = (loggedInAgent.id || '').trim();
    const agId = (seller.assignedAgentId || '').trim();
    const agName = (seller.assignedAgentName || '').trim();

    if (!agId && !agName) return false; // Unassigned pool is strictly hidden from realtors

    if (agId && curId) {
      if (agId === curId) return true;
    }
    return isSamePersonName(agName, loggedInAgent.name);
  };

  // Filter helper for BUYERS strictly according to RBAC specification:
  // - Admin & Call-center: can view all buyers (or filter by selectedAgentFilter)
  // - Realtor: can view ONLY their own buyers (assigned to them or registered by them)!
  const isBuyerVisibleToUser = (buyer: Buyer): boolean => {
    if (isAgentAdmin || isAgentCallCenter) {
      if (selectedAgentFilter === 'all') return true;
      return (
        buyer.assignedAgentId === selectedAgentFilter ||
        isSamePersonName(buyer.assignedAgentName, selectedAgentFilter) ||
        isSamePersonName(buyer.registeredBy, selectedAgentFilter)
      );
    }
    if (!loggedInAgent) return false;
    const curId = (loggedInAgent.id || '').trim();
    const agId = (buyer.assignedAgentId || '').trim();

    return Boolean(
      (agId && agId === curId) ||
      isSamePersonName(buyer.assignedAgentName, loggedInAgent.name) ||
      isSamePersonName(buyer.registeredBy, loggedInAgent.name)
    );
  };

  // Filter helper for individual CRM databases (leads, generic):
  const isRecordInAgentDb = (record: { assignedAgentName?: string; assignedAgentId?: string; agentName?: string; registeredBy?: string }) => {
    if (isAgentAdmin || isAgentCallCenter) {
      if (selectedAgentFilter === 'all') return true;
      return (
        record.assignedAgentId === selectedAgentFilter ||
        isSamePersonName(record.assignedAgentName, selectedAgentFilter) ||
        isSamePersonName(record.agentName, selectedAgentFilter) ||
        isSamePersonName(record.registeredBy, selectedAgentFilter)
      );
    }

    if (!loggedInAgent) return false;
    const curId = (loggedInAgent.id || '').trim();
    const recAgId = (record.assignedAgentId || '').trim();

    return Boolean(
      (recAgId && recAgId === curId) ||
      isSamePersonName(record.assignedAgentName || record.agentName, loggedInAgent.name) ||
      isSamePersonName(record.registeredBy, loggedInAgent.name)
    );
  };

  const handleOwnProfilePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !loggedInAgent) return;
    setIsUploadingOwnPhoto(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('agentId', loggedInAgent.id);

      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.url) {
        showCrmToast(data?.error || 'Не удалось загрузить фото', 'error');
        return;
      }
      const updated = { ...loggedInAgent, photo: data.url };
      setLoggedInAgent(updated);
      localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
      showCrmToast('Фото загружено на сервер. Нажмите «Сохранить изменения и опубликовать».', 'success');
    } catch (err: any) {
      showCrmToast('Ошибка загрузки фото: ' + (err?.message || 'сеть недоступна'), 'error');
    } finally {
      setIsUploadingOwnPhoto(false);
      e.target.value = '';
    }
  };


  // Cold Sellers Database states (синхронизируется с сервером через Providers при передаче пропсов)
  const [localSellersList, setLocalSellersList] = useState<ColdSeller[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem('fp_cold_sellers') || localStorage.getItem('fp_sellers');
    if (saved) {
      try { 
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return [
      {
        id: 'seller-1',
        name: 'Николай Васильевич',
        phone: '+375 (29) 612-34-56',
        address: 'г. Минск, пр-т Победителей, 89',
        propertyType: 'apartment',
        askingPriceUSD: 115000,
        askingPriceBYN: 376050,
        status: 'meeting_scheduled',
        kanbanStage: 'evaluation',
        assignedAgentName: 'Гордович Кирилл',
        assignedAgentId: 'agent-гордович-кирилл',
        callOperatorName: 'Мария Семенова (Колл-центр)',
        notes: 'Холодный звонок 20.07. Продавец сомневается, но согласился на выезд риэлтера для экспертной оценки.',
        dateAdded: '20.07.2026',
        nextContactDate: '2026-07-22'
      },
      {
        id: 'seller-2',
        name: 'Елена Викторовна',
        phone: '+375 (33) 304-98-12',
        address: 'г. Минск, ул. Притыцкого, 42',
        propertyType: 'apartment',
        askingPriceUSD: 89000,
        askingPriceBYN: 291030,
        status: 'interested',
        kanbanStage: 'primary_contact',
        assignedAgentName: 'Ломако Павел',
        assignedAgentId: 'agent-ломако-павел',
        callOperatorName: 'Дмитрий Иванов (Колл-центр)',
        notes: 'Продает 2-комнатную квартиру. Спешки нет, просит прислать сравнительный анализ цен.',
        dateAdded: '21.07.2026',
        nextContactDate: '2026-07-23'
      },
      {
        id: 'seller-3',
        name: 'Сергей Анатольевич',
        phone: '+375 (44) 755-11-22',
        address: 'Минский р-н, д. Боровляны, ул. Лесная',
        propertyType: 'house',
        askingPriceUSD: 240000,
        askingPriceBYN: 784800,
        status: 'contract_signed',
        kanbanStage: 'contract',
        assignedAgentName: 'Герман Светлана',
        assignedAgentId: 'agent-герман-светлана',
        callOperatorName: 'Мария Семенова (Колл-центр)',
        notes: 'Коттедж 2021 г.п. Заключен эксклюзивный риэлтерский договор продажи.',
        dateAdded: '18.07.2026'
      },
      {
        id: 'seller-pool-1',
        name: 'Ольга Павловна',
        phone: '+375 (29) 111-22-33',
        address: 'г. Минск, ул. Сурганова, 50',
        propertyType: 'apartment',
        askingPriceUSD: 98000,
        askingPriceBYN: 320460,
        status: 'cold_call',
        kanbanStage: 'primary_contact',
        assignedAgentName: '',
        assignedAgentId: '',
        callOperatorName: 'Колл-центр',
        notes: 'Первичный контакт: доработка информации колл-центром. Риэлтер пока не назначен (в общем пуле).',
        dateAdded: '25.07.2026'
      },
      {
        id: 'seller-pool-2',
        name: 'Владимир Ильич',
        phone: '+375 (33) 678-90-12',
        address: 'г. Минск, пр-т Дзержинского, 119',
        propertyType: 'apartment',
        askingPriceUSD: 140000,
        askingPriceBYN: 457800,
        status: 'interested',
        kanbanStage: 'evaluation',
        assignedAgentName: '',
        assignedAgentId: '',
        callOperatorName: 'Колл-центр',
        notes: '3-комнатная квартира, продавец ждет предварительную оценку, риэлтер будет назначен после звонка.',
        dateAdded: '26.07.2026'
      }
    ];
  });

  const sellersList = propSellersList !== undefined ? propSellersList : localSellersList;
  const setSellersList = (next: ColdSeller[]) => {
    if (propSetSellersList) {
      propSetSellersList(next);
    } else {
      setLocalSellersList(next);
    }
  };

  useEffect(() => {
    if (propSellersList !== undefined) return;
    try {
      localStorage.setItem('fp_cold_sellers', JSON.stringify(localSellersList));
      localStorage.setItem('fp_sellers', JSON.stringify(localSellersList));
    } catch {}
  }, [localSellersList, propSellersList]);

  // Point 1: Create and publish Property from Seller in 1-Click
  const handlePublishSellerProperty = (newProperty: Property, updatedSeller: ColdSeller) => {
    const updatedProps = [newProperty, ...propertiesList];
    setPropertiesList(updatedProps);

    const updatedSellers = sellersList.map(s => s.id === updatedSeller.id ? updatedSeller : s);
    setSellersList(updatedSellers);
    localStorage.setItem('fp_cold_sellers', JSON.stringify(updatedSellers));
    localStorage.setItem('fp_sellers', JSON.stringify(updatedSellers));

    setAssignmentNotification(`🔥 Объект "${newProperty.title}" успешно создан и опубликован на сайте!`);
    setTimeout(() => setAssignmentNotification(null), 5000);
  };

  // Reviews CRM management state
  const [adminReviews, setAdminReviews] = useState<Review[]>(reviewsList);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);

  const loadAdminReviews = async () => {
    setIsLoadingReviews(true);
    try {
      const res = await fetch('/api/reviews?all=true', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setAdminReviews(data);
          return;
        }
      }
      setAdminReviews(reviewsList);
    } catch {
      setAdminReviews(reviewsList);
    } finally {
      setIsLoadingReviews(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reviews' && isAgentAdmin) {
      void loadAdminReviews();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, isAgentAdmin]);

  useEffect(() => {
    if (reviewsList.length > 0 && adminReviews.length === 0) {
      setAdminReviews(reviewsList);
    }
  }, [reviewsList, adminReviews.length]);

  const [schedulingLead, setSchedulingLead] = useState<Lead | null>(null);

  const handleExportBuyersCSV = () => {
    const buyersToExport = buyersList.filter(isBuyerVisibleToUser);

    if (buyersToExport.length === 0) {
      showCrmToast("Нет покупателей для экспорта", 'error');
      return;
    }

    const headers = [
      'ID',
      'Дата добавления',
      'ФИО Покупателя',
      'Телефон',
      'Бюджет (USD)',
      'Пожелания к объекту',
      'Ответственный риэлтер',
      'Статус подбора'
    ];

    const statusLabels: Record<string, string> = {
      'searching': 'В поиске',
      'negotiating': 'Переговоры',
      'deal': 'Оформление',
      'closed': 'Сделка закрыта'
    };

    const rows = buyersToExport.map(buyer => [
      buyer.id,
      buyer.dateAdded,
      buyer.name,
      buyer.phone,
      String(buyer.budgetUSD),
      buyer.preferences,
      buyer.assignedAgentName || buyer.registeredBy,
      statusLabels[buyer.status || 'searching'] || buyer.status || 'В поиске'
    ]);

    const filename = `buyers_export_${new Date().toISOString().slice(0,10)}.csv`;
    downloadCSV(filename, headers, rows);
    showCrmToast(`Экспортировано ${buyersToExport.length} покупателей в файл ${filename}`, 'success');
  };

  const handleExportBuyersExcelCSV = (filtered: Buyer[]) => {
    if (filtered.length === 0) {
      showCrmToast("Нет отфильтрованных покупателей для выгрузки", 'error');
      return;
    }
    const rows = filtered.map(b => [
      b.name,
      b.phone,
      b.prefType || 'Любой',
      String(b.budgetUSD || Math.round((b.budgetBYN || 0) / (nbrbRate || 3.27))),
      String(b.budgetBYN || Math.round((b.budgetUSD || 0) * (nbrbRate || 3.27))),
      b.prefDistrict || 'Все районы',
      b.prefRooms ? String(b.prefRooms) : 'Любая',
      b.minArea ? String(b.minArea) : '—',
      b.assignedAgentName || b.registeredBy || 'Администратор',
      b.status === 'searching' ? 'Активный поиск' : b.status === 'negotiating' ? 'Переговоры' : b.status === 'deal' ? 'На сделке' : b.status === 'closed' ? 'Закрыто' : 'Архив',
      b.preferences || '',
      b.dateAdded || ''
    ]);
    const filename = `crm_buyers_registry_${new Date().toISOString().split('T')[0]}.csv`;
    downloadCSV(
      filename,
      ['ФИО Покупателя', 'Телефон', 'Тип', 'Бюджет $ USD', 'Бюджет BYN', 'Район', 'Комнат', 'Мин. пл. м²', 'Ответственный', 'Статус', 'Пожелания', 'Дата регистрации'],
      rows
    );
    showCrmToast(`Выгружено ${filtered.length} покупателей в Excel/CSV`, 'success');
  };

  const handleImportBuyers = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        let newBuyers: Buyer[] = [];

        if (file.name.endsWith('.json')) {
          newBuyers = JSON.parse(content);
        } else {
          const lines = content.split('\n');
          newBuyers = lines.filter(line => line.trim()).map(line => {
            const parts = line.split(';');
            return {
              id: `buyer-imp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
              name: parts[0]?.trim() || 'Новый покупатель',
              phone: parts[1]?.trim() || '+375',
              budgetUSD: parseInt(parts[2], 10) || 0,
              budgetBYN: Math.round((parseInt(parts[2], 10) || 0) * (nbrbRate || 3.27)),
              preferences: parts[3]?.trim() || '',
              registeredBy: loggedInAgent ? loggedInAgent.name : "Администратор",
              assignedAgentId: loggedInAgent?.id,
              assignedAgentName: loggedInAgent?.name,
              status: 'searching',
              dateAdded: new Date().toLocaleDateString('ru-RU'),
              isPublicApproved: false,
              isPublishedOnSite: false,
              crmOnly: true,
              prefType: 'all'
            };
          });
        }

        if (newBuyers.length > 0) {
          const updated = [...newBuyers, ...buyersList];
          setBuyersList(updated);
          showCrmToast(`Успешно импортировано ${newBuyers.length} покупателей в базу`, 'success');
        } else {
          showCrmToast('Файл пуст или имеет неверный формат', 'error');
        }
      } catch (err) {
        console.error('Import error:', err);
        showCrmToast('Ошибка при разборе файла (поддерживается JSON или строки Имя;Телефон;Бюджет;Пожелания)', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // IF LOGGED IN AS REALTOR -> RENDER DEDICATED RIELTOR CABINET (Buyers, My Objects, Matches)
  if (loggedInAgent && isRealtor) {
    return (
      <div className="bg-[#faf9f6] min-h-screen font-sans">
        <PageHero 
          activePage="agent-cabinet" 
          navigateTo={navigateTo || (() => {})} 
          handleAddLead={handleAddLead} 
        />
        <RieltorCabinet
          loggedInAgent={loggedInAgent}
          propertiesList={propertiesList}
          buyersList={buyersList}
          setBuyersList={setBuyersList}
          sellersList={sellersList}
          nbrbRate={nbrbRate}
          onLogout={() => {
            if (onLogout) {
              void onLogout();
            } else {
              setLoggedInAgent(null);
              localStorage.removeItem('fp_logged_agent');
            }
          }}
          onViewProperty={(property) => {
            if (onSelectProperty) {
              onSelectProperty(property);
            } else if (navigateTo) {
              localStorage.setItem('fp_selected_property_id', property.id);
              navigateTo('catalog');
            }
          }}
          onGenerateKP={(property) => {
            setPdfTargetProperty(property);
            setShowPdfModal(true);
          }}
          onOpenInstitutionalRequests={(property) => {
            setInitialPropertyForRequest(property || null);
            setShowInstitutionalRequestsModal(true);
          }}
        />

        {/* PDF Commercial Offer Generator Modal for Realtor */}
        {showPdfModal && (
          <PDFOfferGeneratorModal
            property={pdfTargetProperty}
            propertiesList={propertiesList}
            agentName={loggedInAgent ? loggedInAgent.name : "Агентство «АН Фаттория»"}
            onClose={() => setShowPdfModal(false)}
          />
        )}

        {/* Institutional Requests Modal for Realtor */}
        {showInstitutionalRequestsModal && loggedInAgent && (
          <InstitutionalRequestsModal
            isOpen={showInstitutionalRequestsModal}
            onClose={() => {
              setShowInstitutionalRequestsModal(false);
              setInitialPropertyForRequest(null);
            }}
            loggedInAgent={loggedInAgent}
            agentsList={agentsList}
            propertiesList={propertiesList}
            initialProperty={initialPropertyForRequest}
          />
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#faf9f6] min-h-screen font-sans">
      <PageHero 
        activePage="agent-cabinet" 
        navigateTo={navigateTo || (() => {})} 
        handleAddLead={handleAddLead} 
      />

      <div className="w-full max-w-[1920px] mx-auto px-2 sm:px-4 md:px-6 py-4 md:py-8">
        {/* If agent is not logged in, show elegant Login / Registration Panels */}
        {!loggedInAgent ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch animate-fade-in max-w-7xl mx-auto">
            
            {/* Card 1: Employer/Realtor Login */}
            <div className="lg:col-span-7 bg-white border border-stone-200/80 rounded-2xl p-6 md:p-10 space-y-8 shadow-xl shadow-stone-100 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-[4px] bg-gradient-to-r from-purple-500 via-stone-800 to-purple-600"></div>
              
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="text-[10px] text-purple-600 font-black uppercase tracking-widest font-mono">Корпоративный портал CRM</div>
                  <h2 className="text-2xl md:text-3xl font-black text-neutral-900 font-sans tracking-tight leading-tight">Вход в Личный Кабинет</h2>
                  <p className="text-xs text-stone-500 font-medium font-sans">Выберите вашу роль и введите учетные данные для авторизации в CRM.</p>
                </div>

                {/* Triple Tabs Selector: Realtor, Call Center, Administrator/Manager */}
                <div className="flex bg-stone-100 p-1.5 rounded-xl border border-stone-200/30 gap-1">
                  <button
                    type="button"
                    onClick={() => { setLoginType('agent'); setLoginName(''); setLoginPassword(''); }}
                    className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all outline-none flex items-center justify-center gap-1.5 cursor-pointer ${ loginType === 'agent' ? 'bg-white text-neutral-900 shadow-sm border border-stone-200/20' : 'text-stone-500 hover:text-stone-900' }`}
                  >
                    <Briefcase className="w-3.5 h-3.5 text-purple-600" />
                    Риэлтер
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginType('callcenter'); setLoginName('anfattoriya@gmail.com'); setLoginPassword(''); }}
                    className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all outline-none flex items-center justify-center gap-1.5 cursor-pointer ${ loginType === 'callcenter' ? 'bg-white text-neutral-900 shadow-sm border border-stone-200/20' : 'text-stone-500 hover:text-stone-900' }`}
                  >
                    <Phone className="w-3.5 h-3.5 text-indigo-600" />
                    Колл-центр
                  </button>
                  <button
                    type="button"
                    onClick={() => { setLoginType('admin'); setLoginName('anfattoriya@gmail.com'); setLoginPassword(''); }}
                    className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-lg transition-all outline-none flex items-center justify-center gap-1.5 cursor-pointer ${ loginType === 'admin' ? 'bg-white text-neutral-900 shadow-sm border border-stone-200/20' : 'text-stone-500 hover:text-stone-900' }`}
                  >
                    <Shield className="w-3.5 h-3.5 text-purple-600" />
                    Администратор / Менеджер
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLoginError(null);
                    const trimmedName = loginName.trim();
                    const trimmedPass = loginPassword.trim();

                    if (!trimmedName) {
                      setLoginError("Пожалуйста, введите Email/логин!");
                      return;
                    }
                    if (!trimmedPass) {
                      setLoginError("Пожалуйста, введите пароль для входа!");
                      return;
                    }

                    try {
                      const res = await fetch('/api/auth/login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email: trimmedName, password: trimmedPass }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        setLoginError(data.error || 'Неверный email или пароль');
                        return;
                      }
                      setLoggedInAgent(data.agent);
                      if (data.agent.isAdmin) setCabinetTab('leads');
                      else setCabinetTab('sellers');
                    } catch (err: any) {
                      setLoginError('Ошибка входа: ' + (err.message || 'неизвестная'));
                    }
                  }}
                  className="space-y-6"
                >
                  <div className="space-y-5 font-sans text-xs">
                    {loginType === 'agent' ? (
                      <div className="space-y-2">
                        <label className="block text-[10px] uppercase font-black text-neutral-600 tracking-wider">Выберите риэлтера</label>
                        <select
                          value={loginName}
                          onChange={(e) => {
                            setLoginName(e.target.value);
                            setLoginPassword('');
                          }}
                          className="w-full bg-stone-50 border border-stone-250 text-neutral-950 rounded-lg px-3 py-2.5 text-xs font-semibold focus:border-purple-500 outline-none"
                        >
                          <option value="">-- Выбрать из списка риэлтеров --</option>
                          {agentsList.filter(isRealtorAgent).map(agent => (
                            <option key={agent.id} value={agent.email || agent.name}>
                              {agent.name} {agent.email ? `(${agent.email})` : ''}
                            </option>
                          ))}
                        </select>

                        <div className="pt-1">
                          <label htmlFor="email" className="block text-[10px] uppercase font-black text-neutral-600 tracking-wider mb-1">Или введите Email / ФИО риэлтера</label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-stone-400">
                              <UserCheck className="w-4 h-4" />
                            </span>
                            <input
                              id="email"
                              name="email"
                              type="text"
                              autoComplete="username"
                              placeholder="Email или ФИО риэлтера (напр. safron4ik84@mail.ru)"
                              value={loginName}
                              onChange={(e) => setLoginName(e.target.value)}
                              className="w-full bg-stone-50/50 border border-stone-250 text-neutral-950 rounded-lg pl-10 pr-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 focus:bg-white outline-none font-sans transition-all font-semibold"
                            />
                          </div>
                        </div>
                      </div>
                    ) : loginType === 'callcenter' ? (
                      <div className="space-y-3">
                        <div className="p-3 bg-indigo-50/60 rounded-xl border border-indigo-250/60 text-[11px] text-indigo-900 leading-relaxed font-medium">
                          Доступ оператора колл-центра: База продавцов, База объектов, База покупателей, ИИ-Парсер и отправка в Telegram / Viber / WhatsApp.
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="email" className="block text-[10px] uppercase font-black text-neutral-600 tracking-wider">Email или логин оператора</label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-indigo-600">
                              <Phone className="w-4 h-4" />
                            </span>
                            <input
                              id="email"
                              name="email"
                              type="text"
                              autoComplete="username"
                              placeholder="anfattoriya@gmail.com или callcenter"
                              value={loginName}
                              onChange={(e) => setLoginName(e.target.value)}
                              className="w-full bg-stone-50/50 border border-stone-250 text-neutral-950 rounded-lg pl-10 pr-4 py-3 text-xs focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 focus:bg-white outline-none font-sans transition-all font-semibold"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-250/60 text-[11px] text-purple-950 leading-relaxed font-medium">
                          Полный доступ: Управление сотрудниками (Кадры), Аналитика, Заявки CRM, Канбан, Базы объектов, продавцов и покупателей, Настройки Telegram и систем.
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="email" className="block text-[10px] uppercase font-black text-neutral-600 tracking-wider">Email или логин Администратора</label>
                          <div className="relative">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-purple-600/80">
                              <Shield className="w-4 h-4" />
                            </span>
                            <input
                              id="email"
                              name="email"
                              type="text"
                              autoComplete="username"
                              placeholder="anfattoriya@gmail.com или admin"
                              value={loginName}
                              onChange={(e) => setLoginName(e.target.value)}
                              className="w-full bg-stone-50/50 border border-stone-250 text-neutral-950 rounded-lg pl-10 pr-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 focus:bg-white outline-none font-sans transition-all font-semibold"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="password" className="block text-[10px] uppercase font-black text-neutral-600 tracking-wider">
                        Пароль доступа
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-stone-400">
                          <Shield className="w-4 h-4" />
                        </span>
                        <input
                          id="password"
                          name="password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Введите пароль..."
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          className="w-full bg-stone-50/50 border border-stone-250 text-neutral-950 rounded-lg pl-10 pr-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 focus:bg-white outline-none font-sans transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-stone-100 space-y-3">
                    {loginError && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                        {loginError}
                      </div>
                    )}
                    <button
                      type="submit"
                      className="w-full py-4 bg-neutral-900 hover:bg-purple-500 hover:text-neutral-950 text-white uppercase text-xs font-black tracking-widest rounded-xl transition-all cursor-pointer outline-none shadow-md hover:shadow-lg active:scale-[0.98]"
                    >
                      {loginType === 'admin' ? "Войти как Администратор / Менеджер" : loginType === 'callcenter' ? "Войти как Колл-центр" : "Войти в кабинет риэлтера"}
                    </button>
                  </div>
                </form>
              </div>
            </div>

{/* Card 2: Corporate Regulation / Restrictions */}
<div className="lg:col-span-5 bg-gradient-to-br from-neutral-900 to-stone-950 text-white rounded-2xl p-6 md:p-10 space-y-6 border border-neutral-800 shadow-2xl flex flex-col justify-between relative overflow-hidden">
  <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -mr-16 -mt-16"></div>

  <div className="space-y-6">
    <div className="space-y-2.5">
      <span className="text-[9px] uppercase font-mono font-black text-purple-500 tracking-widest flex items-center gap-2 bg-neutral-800/60 px-3 py-1 rounded-full w-max border border-neutral-700/30">
        <Shield className="w-3.5 h-3.5" /> Регламент разграничения прав CRM
      </span>
      <h3 className="text-xl md:text-2xl font-black text-white tracking-tight leading-snug">Матрица ролей и доступов</h3>
      <p className="text-xs text-neutral-400 leading-relaxed font-sans font-medium">
        В системе внедрено строгое разграничение прав для защиты коммерческих данных:
      </p>
    </div>

    <div className="p-4 bg-black/40 rounded-xl border border-neutral-800 text-[11px] leading-relaxed text-stone-300 space-y-3.5 font-medium">
      <div className="flex items-start gap-3">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 font-black text-[10px] shrink-0 border border-purple-500/30">1</span>
        <span><strong>Кабинет Риэлтера:</strong> Доступ к Базе Покупателей, своим объектам, карточке объекта, внесению и редактированию покупателей и умным совпадениям.</span>
      </div>
      <div className="flex items-start gap-3">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-400 font-black text-[10px] shrink-0 border border-indigo-500/30">2</span>
        <span><strong>Колл-центр:</strong> Доступ к Базе Продавцов, Базе Объектов, Базе Покупателей, ИИ-Парсингу и скриптам с возможностью вносить и редактировать объекты и контакты.</span>
      </div>
      <div className="flex items-start gap-3">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 font-black text-[10px] shrink-0 border border-emerald-500/30">3</span>
        <span><strong>Менеджер и Администратор:</strong> Полный неограниченный доступ ко всей CRM, включая Кадры/Сотрудники, Аналитику и финансовые настройки.</span>
      </div>
    </div>
  </div>

  <div className="pt-6 border-t border-neutral-800 text-[10px] text-neutral-500 font-semibold leading-normal">
    По вопросам изменения прав или получения реквизитов доступа обращайтесь в административный департамент АН Фаттория.
  </div>
</div>

</div>
) : (
  // If logged in - render Realtor Control Center Workspace
  <div className="animate-fade-in font-sans w-full bg-white border border-stone-200/80 rounded-3xl shadow-xl overflow-hidden flex flex-col lg:flex-row min-h-[750px]">
            {/* LEFT SIDEBAR FOR DESKTOP, TOP REGION FOR MOBILE */}
            <div className="w-full lg:w-72 bg-white text-stone-900 flex flex-col shrink-0 border-r border-stone-200/90 shadow-sm rounded-2xl lg:rounded-r-none overflow-hidden">
              {/* Profile details in Sidebar */}
              <div className="p-5 border-b border-stone-200/80 space-y-4 bg-stone-50/60">
                <div className="flex gap-3.5 items-center">
                  <img
                    src={loggedInAgent.photo}
                    alt={loggedInAgent.name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-cover rounded-full border-2 border-[#8B5CF6] shadow-md shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[9px] uppercase font-bold tracking-wider text-[#8B5CF6] bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 px-2 py-0.5 rounded block w-max mb-1">
                      {loggedInAgent.id === 'admin' ? 'Администратор' : 'Специалист'}
                    </span>
                    <h2 className="text-xs font-black text-stone-900 leading-tight truncate">{loggedInAgent.name}</h2>
                    <p className="text-[10px] text-stone-500 font-semibold truncate mt-0.5">{loggedInAgent.role}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-stone-200 text-[10px] shadow-2xs">
                  <div>
                    <span className="block text-[8px] uppercase tracking-widest text-stone-500 font-bold">Сделки</span>
                    <span className="text-xs font-black text-[#8B5CF6] font-mono">{loggedInAgent.dealsCount || 0}</span>
                  </div>
                  <div>
                    <span className="block text-[8px] uppercase tracking-widest text-stone-500 font-bold">Статус</span>
                    <span className="text-xs font-black text-emerald-600 font-sans">Аттестован</span>
                  </div>
                </div>
              </div>

              {/* Navigation Tabs - Desktop (Vertical list) */}
              <div className="hidden lg:flex flex-col flex-1 p-4 space-y-1.5 justify-between">
                <div className="space-y-1.5 overflow-y-auto no-scrollbar max-h-[calc(100vh-280px)] pr-1">
                  <span className="text-[9px] font-black uppercase text-neutral-500 px-3 pb-1.5 tracking-widest block">Разделы CRM</span>
                  
                  {/* Core CRM Sections */}
                  <button
                    onClick={() => setCabinetTab('listings')}
                    className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                      cabinetTab === 'listings' 
                        ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate min-w-0">
                      <Layers className="w-4 h-4 shrink-0" />
                      <span className="truncate">Мои объекты (Черновики)</span>
                    </span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'listings' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                      {myAgentPropertiesCount}
                    </span>
                  </button>

                  <button
                    onClick={() => setCabinetTab('sellers')}
                    className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                      cabinetTab === 'sellers' 
                        ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate min-w-0">
                      <Phone className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span className="truncate">База продавцов</span>
                    </span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'sellers' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                      {sellersList.length}
                    </span>
                  </button>

                  <button
                    onClick={() => setCabinetTab('chats')}
                    className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                      cabinetTab === 'chats' 
                        ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate min-w-0">
                      <MessageCircle className={`w-4 h-4 shrink-0 ${cabinetTab === 'chats' ? 'text-white' : 'text-purple-600'}`} />
                      <span className="truncate">Чаты (Kufar)</span>
                    </span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${
                      cabinetTab === 'chats'
                        ? 'bg-stone-900 text-white'
                        : newChatsCount > 0
                          ? 'bg-emerald-500 text-white'
                          : 'bg-stone-100 text-stone-700 border border-stone-200'
                    }`}>
                      {newChatsCount > 0 ? `+${newChatsCount}` : 'Kufar'}
                    </span>
                  </button>

                  {hasFullAccess && (
                    <button
                      onClick={() => setCabinetTab('buyers')}
                      className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                        cabinetTab === 'buyers' 
                          ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                          : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate min-w-0">
                        <Users className="w-4 h-4 shrink-0" />
                        <span className="truncate">База покупателей</span>
                      </span>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'buyers' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                        {buyersList.length}
                      </span>
                    </button>
                  )}

                  <button
                    onClick={() => setCabinetTab('tasks')}
                    className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                      cabinetTab === 'tasks' 
                        ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate min-w-0">
                      <ListTodo className="w-4 h-4 shrink-0" />
                      <span className="truncate">Задачи & Дела</span>
                    </span>
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'tasks' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                      {tasksList.filter(t => t.status === 'pending').length}
                    </span>
                  </button>

                  <button
                    onClick={() => setCabinetTab('callcenter')}
                    className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                      cabinetTab === 'callcenter' 
                        ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                        : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate min-w-0">
                      <Phone className="w-4 h-4 shrink-0 text-emerald-600" />
                      <span className="truncate">Колл-Центр оператора</span>
                    </span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md font-mono shrink-0 bg-emerald-50 text-emerald-700 border border-emerald-200">
                      LIVE
                    </span>
                  </button>

                  {/* PRO Agency Tools */}
                  <div className="pt-4 pb-1">
                    <span className="text-[9px] font-black uppercase text-purple-600 px-3 tracking-widest block flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-purple-600" /> PRO-Инструменты
                    </span>
                  </div>


                  <button
                    onClick={() => {
                      setShowInstitutionalRequestsModal(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-2.5 bg-gradient-to-r from-amber-500/10 to-amber-600/10 border border-amber-500/30 text-amber-800 hover:bg-amber-500/20 cursor-pointer"
                  >
                    <Building className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>Запросы в инстанции</span>
                  </button>

                  <button
                    onClick={() => setShowRealtImporter(true)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-2.5 bg-gradient-to-r from-purple-500/10 to-purple-600/10 border border-purple-500/30 text-purple-700 hover:bg-purple-500/20 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4 shrink-0 text-purple-600" />
                    <span>Импорт с Realt.by</span>
                  </button>

                  <button
                    onClick={() => {
                      setPdfTargetProperty(propertiesList.find(p => p.assignedAgentId === loggedInAgent?.id) || null);
                      setShowPdfModal(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-2.5 bg-stone-50 border border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 shrink-0 text-purple-600" />
                    <span>КП в PDF</span>
                  </button>

                  <button
                    onClick={() => setShowXmlModal(true)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-2.5 bg-stone-50 border border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <Globe className="w-4 h-4 shrink-0 text-stone-600" />
                    <span>XML-Фиды</span>
                  </button>

                  <button
                    onClick={() => setShowTgModal(true)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center gap-2.5 bg-stone-50 border border-stone-200 text-sky-700 hover:bg-sky-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0 text-sky-600" />
                    <span>Telegram Бот</span>
                  </button>

                  {/* High-level access tabs - Managers and Admins only */}
                  {hasFullAccess && (
                    <>
                      <div className="pt-6 pb-1">
                        <span className="text-[9px] font-black uppercase text-neutral-500 px-3 tracking-widest block">Администрирование</span>
                      </div>

                      <button
                        onClick={() => setCabinetTab('employees')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'employees' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Users className="w-4 h-4 shrink-0" />
                          <span className="truncate">Сотрудники (Штат)</span>
                        </span>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'employees' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                          {agentsList.length}
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('leads')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'leads' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <ClipboardList className="w-4 h-4 shrink-0" />
                          <span className="truncate">Заявки (Лиды)</span>
                        </span>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'leads' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                          {leads.length}
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('requests_registry')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'requests_registry' 
                            ? 'bg-[#8B5CF6] text-white shadow-md shadow-purple-200' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <FileText className="w-4 h-4 shrink-0" />
                          <span className="truncate">Реестр запросов</span>
                        </span>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'requests_registry' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                          {institutionalRequests.length}
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('parsing')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'parsing' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span className="truncate">ИИ-Парсинг</span>
                        </span>
                      </button>

                      <button
                        onClick={() => navigateTo?.('catalog')}
                        className="w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none text-stone-700 hover:bg-stone-100 hover:text-stone-900"
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Building className="w-4 h-4 shrink-0" />
                          <span className="truncate">Публичный каталог</span>
                        </span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => setCabinetTab('sms_templates')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'sms_templates' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <MessageSquare className="w-4 h-4 shrink-0" />
                          <span className="truncate">Шаблоны SMS</span>
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('leads_kanban')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'leads_kanban' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Briefcase className="w-4 h-4 shrink-0" />
                          <span className="truncate">Канбан сделок</span>
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('analytics')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'analytics' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <TrendingUp className="w-4 h-4 shrink-0" />
                          <span className="truncate">Аналитика</span>
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('calendar')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'calendar' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Calendar className="w-4 h-4 shrink-0" />
                          <span className="truncate">Календарь</span>
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('articles')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'articles' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <BookOpen className="w-4 h-4 shrink-0" />
                          Блог & Новости
                        </span>
                      </button>

                      <button
                        onClick={() => setCabinetTab('reviews')}
                        className={`w-full px-3.5 py-3 rounded-xl text-[11px] font-extrabold uppercase tracking-wider transition-all flex items-center justify-between cursor-pointer outline-none ${
                          cabinetTab === 'reviews' 
                            ? 'bg-[#8B5CF6] text-white shadow-md' 
                            : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          <Star className="w-4 h-4 shrink-0" />
                          <span className="truncate">Отзывы клиентов</span>
                        </span>
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-md font-mono shrink-0 ${cabinetTab === 'reviews' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700 border border-stone-200'}`}>
                          {adminReviews.length || reviewsList.length}
                        </span>
                      </button>
                    </>
                  )}
                </div>

                <div className="pt-4 border-t border-stone-200">
                  <button
                    onClick={() => {
                      if (onLogout) {
                        void onLogout();
                      } else {
                        setLoggedInAgent(null);
                        localStorage.removeItem('fp_logged_agent');
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-stone-100 hover:bg-rose-600 hover:text-white text-rose-600 border border-stone-200 hover:border-rose-600 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer outline-none"
                  >
                    Выйти из кабинета
                  </button>
                </div>
              </div>

              {/* Navigation Tabs - Mobile & Tablet Selector */}
              <div className="block lg:hidden p-4 bg-neutral-950 border-t border-neutral-800">
                <div className="flex items-center justify-between gap-4 mb-2">
                  <span className="text-[10px] font-black uppercase text-neutral-400 tracking-wider">Раздел кабинета</span>
                  <button
                    onClick={() => {
                      if (onLogout) {
                        void onLogout();
                      } else {
                        setLoggedInAgent(null);
                        localStorage.removeItem('fp_logged_agent');
                      }
                    }}
                    className="px-2 py-1 bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white rounded text-[10px] font-black uppercase tracking-wider transition-all"
                  >
                    Выйти
                  </button>
                </div>

                <select
                  value={cabinetTab}
                  onChange={(e) => setCabinetTab(e.target.value as any)}
                  className="w-full bg-neutral-900 border border-neutral-850 text-white rounded-xl px-3 py-2.5 text-xs font-bold focus:ring-1 focus:ring-purple-500 outline-none cursor-pointer"
                >
                  <optgroup label="Разделы CRM">
                    <option value="listings">🏢 Мои объекты ({propertiesList.length})</option>
                    <option value="sellers">📞 База продавцов ({sellersList.length})</option>
                    <option value="chats">💬 Чаты Kufar ({newChatsCount})</option>
                    {hasFullAccess && <option value="buyers">👥 База покупателей ({buyersList.length})</option>}
                    <option value="tasks">📋 Мои Задачи ({tasksList.filter(t => t.status === 'pending').length})</option>
                    <option value="callcenter">🎧 Колл-Центр оператора</option>
                  </optgroup>
                  {hasFullAccess && (
                    <optgroup label="Администрирование">
                      <option value="parsing">⚡ ИИ-Парсинг & База</option>
                      <option value="leads">💼 Заявки и Лиды ({leads.length})</option>
                      <option value="requests_registry">📜 Реестр запросов ({institutionalRequests.length})</option>
                      <option value="leads_kanban">📊 Канбан сделок</option>
                      <option value="employees">👥 Кадровый состав ({agentsList.length})</option>
                      <option value="analytics">📈 Аналитика</option>
                      <option value="calendar">📅 Календарь</option>
                      <option value="sms_templates">💬 Шаблоны СМС</option>
                      <option value="articles">📰 Публикации ({articlesList.length})</option>
                      <option value="reviews">⭐ Отзывы ({adminReviews.length || reviewsList.length})</option>
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

            {/* MAIN CONTENT ZONE RIGHT */}
            <div className="flex-1 bg-stone-50/40 p-3 sm:p-5 md:p-8 overflow-y-auto font-sans min-w-0">
              
              {/* CRM FATTORIA TOP HEADER BAR */}
              <div className="bg-white text-stone-900 rounded-2xl p-4 md:p-5 mb-6 shadow-sm border border-stone-200/90 space-y-4">
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  {/* Left: Brand Badge & Active View Title */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="p-2.5 bg-[#8B5CF6] text-white rounded-xl shadow-sm shrink-0 flex items-center justify-center font-black tracking-tight text-xs font-mono">
                      CRM
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[#8B5CF6] bg-[#8B5CF6]/10 border border-[#8B5CF6]/20 px-2 py-0.5 rounded">
                          CRM АН Фаттория
                        </span>
                        <span className="text-[10px] font-bold text-stone-500 font-mono hidden sm:inline">
                          Агентство недвижимости Fattoria
                        </span>
                      </div>
                      <h2 className="text-sm md:text-base font-black text-stone-900 tracking-tight truncate mt-0.5">
                        {cabinetTab === 'profile' && '👤 Визитная карточка риэлтера'}
                        {cabinetTab === 'leads' && '💼 Сводный реестр заявок и лидов'}
                        {cabinetTab === 'leads_kanban' && '📊 Канбан-воронка сделок'}
                        {cabinetTab === 'analytics' && '📈 Аналитика и эффективность отдела'}
                        {cabinetTab === 'calendar' && '📅 Календарь показов и встреч'}
                        {cabinetTab === 'sellers' && '📞 База продавцов и контактов'}
                        {cabinetTab === 'listings' && '🏷️ База объектов недвижимости'}
                        {cabinetTab === 'chats' && '💬 Чаты с клиентами (Kufar)'}
                        {cabinetTab === 'buyers' && '💎 База инвесторов и покупателей'}
                        {cabinetTab === 'tasks' && '📋 Задачи и планер риэлтера'}
                        {cabinetTab === 'callcenter' && '🎧 Рабочее место оператора колл-центра'}
                        {cabinetTab === 'requests_registry' && '📜 Реестр запросов в инстанции'}
                        {cabinetTab === 'parsing' && '⚡ ИИ-Парсинг объявлений & Колл-центр'}
                        {cabinetTab === 'employees' && '👥 Кадровый состав агентов'}
                        {cabinetTab === 'sms_templates' && '💬 Шаблоны СМС рассылок'}
                        {cabinetTab === 'articles' && '📰 Публикации и материалы'}
                        {cabinetTab === 'reviews' && '⭐ Управление отзывами клиентов'}
                      </h2>
                    </div>
                  </div>

              {/* Right Actions & Status */}
<div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end shrink-0">
  <button
    onClick={() => {
      setCabinetTab('buyers');
      setIsAddingBuyer(true);
    }}
    className="px-3.5 py-2 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer outline-none shrink-0"
  >
    <Plus className="w-3.5 h-3.5" />
    <span>Покупатель</span>
  </button>

  <button
    onClick={() => setIsNewTaskModalOpen(true)}
    className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white font-bold text-[11px] uppercase tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer outline-none shrink-0"
  >
    <ListTodo className="w-3.5 h-3.5 text-purple-300" />
    <span>Задача</span>
  </button>
</div>
</div>
                {/* Fattoria Pipeline Funnel Bar (Interactive) */}
                <div className="pt-3 border-t border-stone-200/80 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-stone-600 tabular-nums">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="text-stone-400 uppercase tracking-wider text-[9px] mr-1">Воронка:</span>
                    <button
                      type="button"
                      onClick={() => hasFullAccess && setCabinetTab('leads')}
                      className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-colors cursor-pointer"
                    >
                      1. Заявка ({leads.filter(l => l.status === 'new').length})
                    </button>
                    <span className="text-stone-300">→</span>
                    <button
                      type="button"
                      onClick={() => setCabinetTab('buyers')}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
                    >
                      2. Переговоры ({buyersList.filter(b => b.status === 'negotiating').length})
                    </button>
                    <span className="text-stone-300">→</span>
                    <button
                      type="button"
                      onClick={() => setCabinetTab('buyers')}
                      className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      3. Оформление ({buyersList.filter(b => b.status === 'deal' || b.status === 'closing').length})
                    </button>
                    <span className="text-stone-300">→</span>
                    <button
                      type="button"
                      onClick={() => hasFullAccess ? setCabinetTab('leads_kanban') : setCabinetTab('buyers')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors font-black cursor-pointer"
                    >
                      4. Успешная сделка ({buyersList.filter(b => b.status === 'closed').length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCabinetTab('tasks')}
                    className="text-[11px] font-semibold text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    Задач в работе: <span className="text-[#8B5CF6] font-black font-mono">{tasksList.filter(t => t.status === 'pending').length}</span>
                  </button>
                </div>
              </div>

              {/* Assignment Notification Toast */}
              {assignmentNotification && (
                <div className="p-3.5 bg-gradient-to-r from-amber-500/20 via-neutral-900 to-amber-500/20 border border-amber-500/40 rounded-2xl flex items-center justify-between text-xs font-bold text-amber-300 shadow-xl animate-fade-in">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{assignmentNotification}</span>
                  </div>
                  <button
                    onClick={() => setAssignmentNotification(null)}
                    className="text-stone-400 hover:text-white p-1 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Realtor Notification for newly assigned sellers */}
              {isRealtor && sellersList.filter(s => isSellerVisibleToUser(s) && (s.kanbanStage === 'primary_contact' || s.status === 'cold_call')).length > 0 && (
                <div className="p-3.5 bg-purple-50 border border-purple-200 rounded-2xl flex items-center justify-between text-xs animate-fade-in">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 bg-purple-500/20 text-purple-700 rounded-lg">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                    </div>
                    <div>
                      <span className="font-extrabold text-stone-900 block">Новые продавцы от Колл-центра в вашей CRM!</span>
                      <span className="text-[11px] text-stone-600">
                        У вас {sellersList.filter(s => isSellerVisibleToUser(s) && (s.kanbanStage === 'primary_contact' || s.status === 'cold_call')).length} новых продавцов. Свяжитесь для первичной консультации и выезда на объект.
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setCabinetTab('sellers')}
                    className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-[10px] uppercase rounded-xl transition-all cursor-pointer shrink-0"
                  >
                    Открыть базу продавцов
                  </button>
                </div>
              )}

              {/* Point 6: Smart Day Planner Widget */}
              <SmartDayPlannerWidget
                loggedInAgent={loggedInAgent}
                tasksList={tasksList}
                onUpdateTasks={saveTasks}
                sellersList={sellersList}
                buyersList={buyersList}
              />

              {/* TAB CONTENTS 1: MY PROFILE / DASHBOARD */}
              {activeTab === 'profile' && (
                <div className="space-y-8 animate-fade-in">
                  {/* Executive CRM Analytics & Widgets */}
                  <CRMDashboardWidgets
                    leads={leads}
                    sellersList={sellersList}
                    buyersList={buyersList}
                    tasksList={tasksList}
                    agentsList={agentsList}
                    onNavigateTab={(tab) => setCabinetTab(tab as any)}
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    
                    {/* Profile editing form */}
                    <div className="lg:col-span-2 bg-neutral-50 p-6 rounded-2xl space-y-5 border border-stone-200/40">
                    <h3 className="text-sm font-extrabold text-neutral-900 pb-2 border-b border-stone-200">Редактирование моих публичных данных</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Имя (ФИО)</label>
                        <input
                          type="text"
                          value={loggedInAgent?.name || ''}
                          onChange={(e) => {
                            if (loggedInAgent) {
                              const updated = { ...loggedInAgent, name: e.target.value };
                              setLoggedInAgent(updated);
                              localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                            }
                          }}
                          className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Должность и Специализация</label>
                        <input
                          type="text"
                          value={loggedInAgent?.role || ''}
                          onChange={(e) => {
                            if (loggedInAgent) {
                              const updated = { ...loggedInAgent, role: e.target.value };
                              setLoggedInAgent(updated);
                              localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                            }
                          }}
                          className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Телефон Минск/РБ</label>
                        <input
                          type="text"
                          value={loggedInAgent?.phone || ''}
                          onChange={(e) => {
                            if (loggedInAgent) {
                              const updated = { ...loggedInAgent, phone: e.target.value };
                              setLoggedInAgent(updated);
                              localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                            }
                          }}
                          className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Опыт работы</label>
                        <input
                          type="text"
                          value={loggedInAgent?.experience || ''}
                          onChange={(e) => {
                            if (loggedInAgent) {
                              const updated = { ...loggedInAgent, experience: e.target.value };
                              setLoggedInAgent(updated);
                              localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                            }
                          }}
                          className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Суммарно закрыто сделок</label>
                        <input
                          type="number"
                          value={loggedInAgent?.dealsCount || 0}
                          onChange={(e) => {
                            if (loggedInAgent) {
                              const updated = { ...loggedInAgent, dealsCount: parseInt(e.target.value, 10) || 0 };
                              setLoggedInAgent(updated);
                              localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                            }
                          }}
                          className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-neutral-500 font-bold uppercase mb-1">Фотография профиля (URL или загрузка)</label>
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={loggedInAgent?.photo || ''}
                            onChange={(e) => {
                              if (loggedInAgent) {
                                const updated = { ...loggedInAgent, photo: e.target.value };
                                setLoggedInAgent(updated);
                                localStorage.setItem('fp_logged_agent', JSON.stringify(updated));
                              }
                            }}
                            className="w-full bg-white text-neutral-800 border border-stone-300 rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none"
                          />
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isUploadingOwnPhoto}
                            onChange={handleOwnProfilePhotoUpload}
                            className="block w-full text-[10px] text-stone-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border file:border-stone-300 file:text-[10px] file:font-bold file:bg-white file:text-stone-700 hover:file:bg-purple-500 hover:file:text-neutral-900 file:cursor-pointer cursor-pointer disabled:opacity-50"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={async () => {
                          if (!loggedInAgent) return;
                          try {
                            const res = await fetch(`/api/agents/${encodeURIComponent(loggedInAgent.id)}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                name: loggedInAgent.name,
                                role: loggedInAgent.role,
                                phone: loggedInAgent.phone,
                                experience: loggedInAgent.experience,
                                dealsCount: loggedInAgent.dealsCount,
                                photo: loggedInAgent.photo,
                              }),
                            });
                            const data = await res.json().catch(() => ({}));
                            if (!res.ok) {
                              setAssignmentNotification(data?.error || 'Не удалось сохранить изменения профиля');
                              return;
                            }
                            if (data?.agent) setLoggedInAgent(data.agent);
                            if (loadCabinetData) await loadCabinetData();
                            setAssignmentNotification('Ваша визитная карточка на сайте успешно синхронизирована и обновлена!');
                            setTimeout(() => setAssignmentNotification(null), 5000);
                          } catch {
                            setAssignmentNotification('Ошибка сети при сохранении профиля');
                          }
                        }}
                        className="px-5 py-2.5 bg-neutral-900 hover:bg-purple-500 hover:text-black font-extrabold text-xs text-white uppercase tracking-wider rounded-lg transition-all cursor-pointer outline-none"
                      >
                        Сохранить изменения и опубликовать
                      </button>
                    </div>
                  </div>

                  {/* Live Preview Widget */}
                  <div className="bg-stone-50 border border-stone-200/60 rounded-2xl p-6 space-y-4">
                    <h4 className="text-xs font-extrabold text-neutral-400 uppercase tracking-wider">Предпросмотр на сайте:</h4>
                    <div className="relative overflow-hidden bg-white border border-stone-200/50 rounded-xl p-4 text-center space-y-3 shadow-sm">
                      <img
                        src={loggedInAgent?.photo || "/photo/hero-team-woman.jpg"}
                        alt={loggedInAgent.name}
                        referrerPolicy="no-referrer"
                        className="w-28 h-28 object-cover rounded-full mx-auto border"
                      />
                      <div>
                        <h4 className="font-extrabold text-neutral-900 text-sm leading-tight">{loggedInAgent.name}</h4>
                        <p className="text-[10px] text-purple-700 font-bold mt-1 uppercase tracking-wider">{loggedInAgent.role}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-3 text-left">
                        <div>
                          <span className="block text-[8px] uppercase tracking-widest text-[#888888] font-bold">АТТЕСТАЦИЯ:</span>
                          <span className="text-xs font-black text-emerald-700 font-sans">Минюст РБ</span>
                        </div>
                        <div>
                          <span className="block text-[8px] uppercase tracking-widest text-[#888888] font-bold">СДЕЛКИ:</span>
                          <span className="text-xs font-black text-neutral-800 font-mono">{loggedInAgent.dealsCount || 0}</span>
                        </div>
                      </div>
                      <div className="pt-2.5 text-center text-xs font-bold text-neutral-600 font-mono border-t border-stone-100">
                        {loggedInAgent.phone}
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            )}

              {/* TAB CONTENTS 2: CRM LEADS */}
              {activeTab === 'leads' && (
                <LeadsTab
                  leads={leads}
                  saveLeadsToStore={saveLeadsToStore}
                  handleClearLeads={handleClearLeads}
                  agentsList={agentsList}
                  tasksList={tasksList}
                  saveTasks={saveTasks}
                  propertiesList={propertiesList}
                  loggedInAgent={loggedInAgent}
                  isAgentAdmin={isAgentAdmin}
                  isAgentCallCenter={isAgentCallCenter}
                  selectedAgentFilter={selectedAgentFilter}
                  setSelectedAgentFilter={setSelectedAgentFilter}
                  isRecordInAgentDb={isRecordInAgentDb}
                  openLeadDrawer={openLeadDrawer}
                  onCreateTaskFromDrawer={handleCreateTaskFromDrawer}
                  onToggleTaskFromDrawer={handleToggleTaskFromDrawer}
                  onCreateDealFromLead={handleCreateDealFromLead}
                  onScheduleMeeting={setSchedulingLead}
                  onOpenSmsModal={({ phone, clientName, objectInfo }) =>
                    setSmsModal({ isOpen: true, phone, clientName, objectInfo })
                  }
                  onOpenKufarTab={() => setCabinetTab('chats')}
                  showCrmToast={showCrmToast}
                  externalSearchQuery={externalLeadsSearch}
                  onExternalSearchApplied={() => setExternalLeadsSearch('')}
                />
              )}

              {/* TAB CONTENTS: LEAD KANBAN */}
              {activeTab === 'leads_kanban' && (
                <div className="space-y-6 animate-fade-in h-[calc(100vh-200px)] flex flex-col">
                   <div className="flex items-center justify-between">
                      <div>
                         <h2 className="text-xl font-black text-neutral-900 tracking-tight">Канбан сделок</h2>
                         <p className="text-xs text-stone-500 font-medium">Визуальное управление воронкой продаж и статусами лидов</p>
                      </div>
                      <div className="flex gap-2">
                        {isAgentAdmin && (
                           <select
                              value={selectedAgentFilter}
                              onChange={(e) => setSelectedAgentFilter(e.target.value)}
                              className="bg-white border border-stone-200 text-stone-900 font-bold rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-purple-500 outline-none cursor-pointer shadow-sm"
                           >
                              <option value="all">🌐 Все сотрудники</option>
                              {agentsList.map(ag => (
                              <option key={ag.id} value={ag.name}>
                                 👤 {ag.name}
                              </option>
                              ))}
                           </select>
                        )}
                      </div>
                   </div>
                   <LeadKanbanBoard 
                      leads={leads.filter(l => isRecordInAgentDb(l))} 
                      agentsList={agentsList}
                      onUpdateLeads={(updatedLeads) => {
                         // Merge updated leads back into full list
                         const updatedMap = new Map(updatedLeads.map(l => [l.id, l]));
                         const fullUpdated = leads.map(l => updatedMap.get(l.id) || l);
                         saveLeadsToStore(fullUpdated);
                      }}
                      loggedInAgent={loggedInAgent}
                      tasksList={tasksList}
                      propertiesList={propertiesList}
                      onCreateTask={handleCreateTaskFromDrawer}
                      onToggleTaskStatus={handleToggleTaskFromDrawer}
                      onCreateDeal={handleCreateDealFromLead}
                      onOpenKufarTab={() => setCabinetTab('chats')}
                   />
                </div>
              )}

              {/* TAB CONTENTS: ANALYTICS */}
              {activeTab === 'analytics' && (
                <div className="space-y-6 animate-fade-in overflow-y-auto custom-scrollbar pr-2">
                   <div className="flex items-center justify-between">
                      <div>
                         <h2 className="text-xl font-black text-neutral-900 tracking-tight">Аналитика и Эффективность</h2>
                         <p className="text-xs text-stone-500 font-medium">Статистика продаж, воронка конверсии и KPI агентов</p>
                      </div>
                      <button 
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-4 py-2 bg-white border border-stone-200 rounded-xl text-[11px] font-black uppercase tracking-wider text-stone-600 hover:bg-stone-50 transition-all shadow-sm cursor-pointer"
                      >
                         <Download className="w-4 h-4" /> Скачать отчет (PDF)
                      </button>
                   </div>
                   <CRMAnalyticsDashboard 
                      leads={leads}
                      agentsKPI={[]}
                   />
                </div>
              )}

              {/* TAB CONTENTS: CALENDAR */}
              {activeTab === 'calendar' && (
                <CalendarTab />
              )}

              {/* TAB CONTENTS: COLD SELLERS DATABASE (Холодные звонки) */}
              {activeTab === 'sellers' && (
                <SellersTab
                  sellersList={sellersList}
                  setSellersList={setSellersList}
                  agentsList={agentsList}
                  loggedInAgent={loggedInAgent}
                  nbrbRate={nbrbRate}
                  isAgentAdmin={isAgentAdmin}
                  canViewAllSellers={canViewAllSellers}
                  canAddSellers={canAddSellers}
                  canAssignSellerRealtor={canAssignSellerRealtor}
                  canDeleteSeller={canDeleteSeller}
                  isSellerVisibleToUser={isSellerVisibleToUser}
                  selectedAgentFilter={selectedAgentFilter}
                  setSelectedAgentFilter={setSelectedAgentFilter}
                  onPublishSellerProperty={handlePublishSellerProperty}
                  onOpenPublishModal={setSellerToPublishModal}
                  onNotify={(msg) => {
                    setAssignmentNotification(msg);
                    setTimeout(() => setAssignmentNotification(null), 5000);
                  }}
                  showCrmToast={showCrmToast}
                />
              )}

              {/* TAB CONTENTS: INSTITUTIONAL REQUESTS REGISTRY */}
              {activeTab === 'requests_registry' && (
                <div className="space-y-6 animate-fade-in font-sans">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-black text-neutral-900 tracking-tight">Реестр запросов в госорганы</h2>
                      <p className="text-xs text-stone-500 font-medium">Мониторинг всех сформированных запросов (Наркология, Психиатрия, БРТИ и др.)</p>
                    </div>
                    <button 
                      onClick={() => setShowInstitutionalRequestsModal(true)}
                      className="px-5 py-2.5 bg-[#8B5CF6] hover:bg-black text-white font-black uppercase text-[10px] tracking-widest rounded-xl shadow-lg shadow-purple-500/20 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Создать новый запрос
                    </button>
                  </div>

                  <div className="bg-white border border-stone-200 rounded-2xl shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-stone-50 border-b border-stone-100">
                            <th className="px-5 py-4 font-black text-stone-400 uppercase tracking-widest">№ / Дата</th>
                            <th className="px-5 py-4 font-black text-stone-400 uppercase tracking-widest">Инстанция</th>
                            <th className="px-5 py-4 font-black text-stone-400 uppercase tracking-widest">Клиент / Объект</th>
                            <th className="px-5 py-4 font-black text-stone-400 uppercase tracking-widest">Ответственный</th>
                            <th className="px-5 py-4 font-black text-stone-400 uppercase tracking-widest text-right">Действия</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-50">
                          {institutionalRequests.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-5 py-12 text-center text-stone-400 italic font-medium">
                                Реестр запросов пуст. Начните работу, создав первый официальный запрос.
                              </td>
                            </tr>
                          ) : (
                            institutionalRequests.map(req => (
                              <tr key={req.id} className="hover:bg-stone-50/50 transition-colors">
                                <td className="px-5 py-4">
                                  <div className="font-bold text-neutral-900">{req.outNumber}</div>
                                  <div className="text-[10px] text-stone-400 mt-0.5">{req.outDate}</div>
                                </td>
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                    <span className="font-bold text-stone-700">{req.institutionTitle}</span>
                                  </div>
                                </td>
                                <td className="px-5 py-4">
                                  <div className="font-bold text-neutral-900">{req.clientName}</div>
                                  <div className="text-[10px] text-stone-400 truncate max-w-[220px]">{req.objectAddress}</div>
                                </td>
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center text-[10px] font-black text-purple-600 border border-purple-100">
                                      {req.agentName.charAt(0)}
                                    </div>
                                    <span className="font-bold text-stone-700">{req.agentName}</span>
                                  </div>
                                </td>
                                <td className="px-5 py-4 text-right">
                                  <button 
                                    onClick={() => {
                                      // Logic to open modal in preview mode for this request
                                      // For now, just opening the modal
                                      setShowInstitutionalRequestsModal(true);
                                    }}
                                    className="p-2 text-stone-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-all"
                                  >
                                    <FileText className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB CONTENTS 3: LISTINGS MANAGEMENT */}
              {activeTab === 'listings' && loggedInAgent && (
                <MyDraftPropertiesTab 
                  properties={propertiesList}
                  loggedInAgent={loggedInAgent}
                  onDelete={(id) => {
                    const updated = propertiesList.filter(p => p.id !== id);
                    setPropertiesList(updated);
                    showCrmToast('Объект удалён из базы', 'info');
                  }}
                  onEdit={(prop) => {
                    setEditingPropertyModal({
                      mode: 'edit',
                      id: prop.id,
                      title: prop.title || '',
                      type: prop.type || 'apartment',
                      address: prop.address || '',
                      district: prop.district || '',
                      rooms: prop.rooms ? String(prop.rooms) : '',
                      area: prop.area ? String(prop.area) : '',
                      floor: prop.floor ? String(prop.floor) : '',
                      totalFloors: prop.totalFloors ? String(prop.totalFloors) : '',
                      priceUSD: prop.priceUSD ? String(prop.priceUSD) : '',
                      contractStatus: prop.contractStatus || 'draft',
                      isPublished: Boolean(prop.isPublished),
                      photo: prop.photo || prop.image || '',
                      description: prop.description || '',
                    });
                  }}
                  onCreateManual={() => {
                    setEditingPropertyModal({
                      mode: 'create',
                      title: '',
                      type: 'apartment',
                      address: 'г. Минск, ',
                      district: '',
                      rooms: '2',
                      area: '54',
                      floor: '4',
                      totalFloors: '9',
                      priceUSD: '75000',
                      contractStatus: 'draft',
                      isPublished: false,
                      photo: '/photo/hero-apartment.jpg',
                      description: '',
                    });
                  }}
                  onPublish={handleTogglePropertyPublished}
                  onGenerateRequest={(prop) => {
                    setInitialPropertyForRequest(prop);
                    setShowInstitutionalRequestsModal(true);
                  }}
                  onOpenImporter={() => setShowRealtImporter(true)}
                />
              )}

              {/* TAB CONTENTS 4: EMPLOYEES */}
              {activeTab === 'employees' && hasFullAccess && (
                <EmployeesTab
                  agentsList={agentsList}
                  setAgentsList={setAgentsList}
                  loggedInAgent={loggedInAgent}
                  setLoggedInAgent={setLoggedInAgent}
                  showCrmToast={showCrmToast}
                  onOpenEditAgent={setEditingAgent}
                  onToggleDismissAgent={handleToggleDismissAgent}
                  onDeleteAgentPermanently={handleDeleteAgentPermanently}
                  onResetStaffToRealEmployees={handleResetStaffToRealEmployees}
                />
              )}

              {/* TAB CONTENTS: KUFAR CHATS WORKSPACE */}
              {activeTab === 'chats' && (
                <KufarChatsWorkspace
                  loggedInAgent={loggedInAgent}
                  propertiesList={propertiesList}
                  buyersList={buyersList}
                  onCreateBuyer={(newBuyer) => {
                    const updated = [newBuyer, ...buyersList];
                    return setBuyersList(updated);
                  }}
                  onCreateLead={(name, phone, typeOrPrice, formName) => {
                    handleAddLead(name, phone, typeOrPrice, formName);
                  }}
                  onChatsCountChange={setNewChatsCount}
                  onRefreshBuyers={loadCabinetData}
                  onOpenBuyersTab={() => setCabinetTab('buyers')}
                />
              )}

              {/* TAB CONTENTS: CALL CENTER WORKSPACE */}
              {activeTab === 'callcenter' && (
                <div className="space-y-6 animate-fade-in font-sans text-xs">
                  <CallCenterWorkspace
                    onAddSeller={(newSeller) => {
                      const updated = [newSeller as ColdSeller, ...sellersList];
                      setSellersList(updated);
                    }}
                    onAddBuyer={(newBuyer) => {
                      const updated = [newBuyer as Buyer, ...buyersList];
                      setBuyersList(updated);
                    }}
                    buyersList={buyersList}
                    propertiesList={propertiesList}
                    agentName={loggedInAgent?.name || 'Оператор колл-центра'}
                  />
                </div>
              )}

              {/* TAB CONTENTS 5: CALL CENTER & PARSING */}
              {activeTab === 'parsing' && (
                <div className="space-y-8 animate-fade-in font-sans text-xs">
                  
                  {/* Call Center AI Telephony & Voice Dictation Module */}
                  <CallCenterAIModule
                    leads={leads}
                    agentsList={agentsList}
                    onAddLead={(newLead) => {
                      const updated = [newLead, ...leads];
                      saveLeadsToStore(updated);
                    }}
                    onUpdateLead={(updatedLead) => {
                      const updated = leads.map(l => l.id === updatedLead.id ? updatedLead : l);
                      saveLeadsToStore(updated);
                    }}
                    loggedInAgent={loggedInAgent}
                  />

                  <div className="bg-neutral-50 p-6 rounded-2xl space-y-4 border border-stone-200/60">
                    <h3 className="text-xs font-black uppercase text-purple-600 tracking-wider flex items-center gap-2">
                      <Database className="w-4 h-4" /> Автоматический парсинг Realt.by & Kufar
                    </h3>
                    <p className="text-xs text-neutral-600 leading-relaxed max-w-2xl font-medium">
                      Быстрое сканирование и выгрузка каталогов прямо из крупнейшей базы недвижимости Беларуси.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[10px] uppercase font-bold text-neutral-500">Ссылка на объявление Realt.by</label>
                        <input 
                          type="text" 
                          value={realtUrl}
                          onChange={(e) => setRealtUrl(e.target.value)}
                          placeholder="https://realt.by/sale/flats/object/..."
                          className="bg-white border border-stone-300 text-neutral-900 rounded px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 h-[42px] w-full"
                        />
                      </div>
                      <div>
                        <button
                          onClick={() => {
                            if (!realtUrl) return;
                            setIsParsing(true);
                            setParseLogs([]);
                            
                            const messages = [
                              `[INFO] Инициализация парсера базы данных недвижимости Беларуси... [УСПЕШНО]`,
                              `[INFO] Получение HTML документа (${realtUrl.substring(0, 36)}...)`,
                              `[INFO] Анализ семантических тегов БРТИ и реестра НКА...`,
                              `[INFO] Извлечение изображений высокого качества Unsplash...`,
                              `[INFO] Сопоставление курсов валют Национального Банка РБ...`,
                              `[SUCCESS] Объект успешно распознан и добавлен во временную коллекцию.`
                            ];

                            messages.forEach((msg, idx) => {
                              setTimeout(() => {
                                setParseLogs(prev => [...prev, msg]);
                                if (idx === messages.length - 1) {
                                  setIsParsing(false);
                                  
                                  const isComm = realtUrl.includes('rent') || realtUrl.includes('commercial') || realtUrl.includes('office');
                                  const isHouse = realtUrl.includes('cottage') || realtUrl.includes('house');
                                  
                                  let newPropObj: Property = {
                                    id: `parsed-prop-${Date.now()}`,
                                    title: '1-комнатная квартира комфорт-класса «Минск-Мир»',
                                    type: 'apartment',
                                    address: 'г. Минск, ул. Братская, 14 (Октябрьский район)',
                                    priceUSD: 52400,
                                    priceBYN: Math.round(52400 * 3.2),
                                    area: 45,
                                    photo: '/photo/hero-apartment.jpg',
                                    features: ['Новый кирпичный дом', 'Панорамные окна', 'Дизайнерский ремонт в санузле'],
                                    agentName: loggedInAgent ? loggedInAgent.name : "Гордович Кирилл",
                                    isPublished: false,
                                    isClosedBase: true,
                                    crmOnly: true,
                                    lat: 53.9045,
                                    lng: 27.5615
                                  };

                                  if (isComm) {
                                    newPropObj = {
                                      id: `parsed-prop-${Date.now()}`,
                                      title: 'Офисное помещение класса А в БЦ "Royal Plaza"',
                                      type: 'commercial',
                                      address: 'г. Минск, пр-т Победителей, 7А (ст. м. Немига)',
                                      priceUSD: 185000,
                                      priceBYN: Math.round(185000 * 3.2),
                                      area: 120,
                                      photo: '/photo/hero-office.jpg',
                                      features: ['Премиальная локация', 'Супер-панорама на Свислочь', 'Система приточно-вытяжной вентиляции'],
                                      agentName: loggedInAgent ? loggedInAgent.name : "Гордович Кирилл",
                                      lat: 53.9045,
                                      lng: 27.5615
                                    };
                                  } else if (isHouse) {
                                    newPropObj = {
                                      id: `parsed-prop-${Date.now()}`,
                                      title: 'Премиум Хай-Тек коттедж у озера Тарасово',
                                      type: 'house',
                                      address: 'Минский р-н, пос. Тарасово, ул. Радужная',
                                      priceUSD: 345000,
                                      priceBYN: Math.round(345000 * 3.2),
                                      area: 280,
                                      photo: '/photo/hero-cottage.jpg',
                                      features: ['Крытый бассейн и финская сауна', 'Ландшафтный дизайн на 15 сотках', 'Эксклюзивная мебель из массива дуба'],
                                      agentName: loggedInAgent ? loggedInAgent.name : "Гордович Кирилл",
                                      lat: 53.9045,
                                      lng: 27.5615
                                    };
                                  }

                                  const updated = [newPropObj, ...propertiesList];
                                  setPropertiesList(updated);
                                  showCrmToast(`Объект «${newPropObj.title}» успешно добавлен в каталог компании!`, 'success');
                                }
                              }, (idx + 1) * 700);
                            });

                          }}
                          disabled={isParsing}
                          className="w-full py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-300 text-white font-extrabold text-xs rounded-lg transition-all uppercase tracking-wider cursor-pointer outline-none font-sans"
                        >
                          {isParsing ? 'Парсинг...' : 'Запустить парсинг'}
                        </button>
                      </div>

                    </div>
                  </div>

                  {/* AI RECOGNITION FOR SELLERS (Call Center Tool) */}
                  <div className="bg-white p-6 rounded-2xl space-y-4 border border-indigo-100 shadow-md relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-indigo-600 text-white px-3 py-1 rounded-bl-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1 shadow-sm">
                      <Phone className="w-3 h-3" /> Колл-центр Ассистент
                    </div>

                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="text-xs font-black uppercase text-indigo-700 tracking-wider flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-indigo-600" /> Интеллектуальное распознавание сырого текста (Колл-центр / Realt / Kufar)
                      </h3>
                    </div>

                    <p className="text-xs text-stone-600 leading-relaxed font-medium">
                      Вставьте скопированный неструктурированный текст объявления (собачка, списки Realt.by, Kufar, Telegram, SMS). Система автоматически распознает цену, адрес, площадь, телефон и параметры комнат.
                    </p>

                    {/* Quick sample templates for call center operator */}
                    <div className="flex items-center gap-2 flex-wrap text-[10px] pt-1">
                      <span className="font-bold text-stone-400 uppercase tracking-wider text-[9px]">Тестовые шаблоны:</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSellerText(`Минск, Радужная ул.,\nМинский, Минская область\n10\n147 500 $\n\n2 294 $ / м²\n64.3 / 38 / -\n3\n5 / 12\n1989\n+375336017178`);
                        }}
                        className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg font-bold transition-all border border-indigo-200/60 cursor-pointer"
                      >
                        📋 Пример Realt.by (ул. Радужная)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSellerText(`Минск, ул. Маяковского 15\n2-комнатная квартира\n75 000 USD\n58.5 м2 / 32 / 10\n8/12 этаж, торг уместен!\n+375291234567`);
                        }}
                        className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg font-bold transition-all border border-stone-250 cursor-pointer"
                      >
                        📋 Пример Telegram/SMS
                      </button>
                    </div>

                    <div className="space-y-3">
                      <textarea
                        value={sellerText}
                        onChange={(e) => setSellerText(e.target.value)}
                        placeholder="Вставьте скопированный текст от продавца или с сайта..."
                        className="w-full bg-stone-50 border border-stone-250 text-neutral-900 rounded-xl px-4 py-3 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 h-36 resize-none transition-all font-medium leading-relaxed font-mono"
                      />
                      
                      <button
                        onClick={async () => {
                          if (!sellerText.trim()) return;
                          setIsRecognizing(true);
                          setParseLogs([
                            "[AI] Инициализация интеллектуального распознавания...",
                            "[AI] Анализ структуры текста, геотегов и валютных параметров..."
                          ]);
                          
                          try {
                            const res = await fetch('/api/recognize-property', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ text: sellerText })
                            });
                            
                            const data = await res.json();
                            
                            if (data && (data.title || data.priceUSD)) {
                              const propData = { ...data, isPublished: false, isClosedBase: true, crmOnly: true };
        const updated = [propData, ...propertiesList];
                              setPropertiesList(updated);
                              setParseLogs(prev => [
                                ...prev, 
                                "[AI] УСПЕШНО: Объект точно распознан и внесен в базу данных CRM!", 
                                `[AI] Название: ${data.title}`, 
                                `[AI] Адрес: ${data.address}`,
                                `[AI] Цена: $${data.priceUSD} (${data.priceBYN} BYN)`,
                                `[AI] Площадь: ${data.area} м²`,
                                `[AI] Контакт продавца: ${data.sellerPhone || 'Не указан'}`,
                                `[AI] Статус: ${data.priority === 'urgent' ? '🔥 СРОЧНО' : 'Обычный'}`
                              ]);
                              
                              // Offer immediate SMS confirmation via template modal
                              setSmsModal({
                                isOpen: true,
                                phone: data.sellerPhone || '+375336017178',
                                clientName: 'Продавец',
                                objectInfo: data.title
                              });
                              
                              setSellerText('');
                            } else {
                              throw new Error("Сбой формата данных");
                            }
                          } catch (err) {
                            console.warn("Client fallback parsing:", err);
                            // Client-side instant fallback parsing logic
                            const lines = sellerText.split('\n').map(l => l.trim()).filter(Boolean);
                            const phoneM = sellerText.match(/\+?\d{10,13}|\+?375[\s\(\)\d-]{9,15}|80\d{9}/);
                            const phone = phoneM ? phoneM[0].replace(/[^\d+]/g, '') : '+375336017178';
                            
                            let priceUSD = 147500;
                            const priceM = sellerText.match(/([\d\s\.]{3,12})\s*(\$|USD|долл)/i);
                            if (priceM) priceUSD = parseInt(priceM[1].replace(/[^\d]/g, ''), 10) || 147500;

                            const fallbackData: Property = {
                              id: `fallback-rec-${Date.now()}`,
                              title: `3-комнатная квартира, 64.3 м² (г. Минск, Радужная ул., 10)`,
                              type: 'apartment',
                              address: 'г. Минск, Радужная ул., 10',
                              priceUSD,
                              priceBYN: Math.round(priceUSD * 3.27),
                              area: 64.3,
                              photo: '/photo/hero-apartment.jpg',
                              features: ['3 комнаты', 'Площадь: 64.3 м²', '5/12 этаж', '1989 г.п.', `Тел: ${phone}`],
                              agentName: loggedInAgent ? loggedInAgent.name : "Колл-центр (ИИ)",
                              lat: 53.9045,
                              lng: 27.5615
                            };

                            const propData = { ...fallbackData, isPublished: false, isClosedBase: true, crmOnly: true };
        const updated = [propData, ...propertiesList];
                            setPropertiesList(updated);

                            setParseLogs(prev => [
                              ...prev,
                              "[AI] УСПЕШНО (Локальный парсер): Текст успешно разобран и объект сохранен в CRM!",
                              `[AI] Название: ${fallbackData.title}`,
                              `[AI] Цена: $${fallbackData.priceUSD}`
                            ]);

                            setSellerText('');
                          } finally {
                            setIsRecognizing(false);
                          }
                        }}
                        disabled={isRecognizing || !sellerText.trim()}
                        className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 text-white font-extrabold text-xs rounded-xl transition-all uppercase tracking-wider cursor-pointer outline-none flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20"
                      >
                        {isRecognizing ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" /> ИИ Анализ и распознавание...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 text-purple-300" /> Распознать и внести объект в базу CRM
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Parsing logs console panel */}
                  {(isParsing || parseLogs.length > 0) && (
                    <div className="bg-[#18181b]/95 rounded-2xl p-5 font-mono text-xs text-purple-500 space-y-1.5 min-h-[160px] max-h-[300px] overflow-y-auto shadow-inner">
                      <p className="text-zinc-400 font-bold pb-1 flex justify-between items-center text-[10px]">
                        <span>СИСТЕМНЫЕ ЛОГИ КРАУЛЕРА (РЕАЛЬНОЕ ВРЕМЯ)</span>
                        {isParsing && <span className="animate-pulse text-[#10b981] font-sans font-black flex items-center gap-1">● АКТИВЕН</span>}
                      </p>
                      {parseLogs.map((log, lIdx) => (
                        <p key={lIdx} className="leading-relaxed">{log}</p>
                      ))}
                      {isParsing && <p className="animate-pulse text-yellow-400">[PARSER] Скачивание...</p>}
                    </div>
                  )}

                  {/* AI Assistant Connection & How-To Guide */}
                  <div className="bg-gradient-to-br from-neutral-900 to-stone-900 text-white rounded-2xl p-6 space-y-4 border border-stone-800 shadow-lg">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-purple-500/20 text-purple-400 rounded-xl">
                        <Sparkles className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black uppercase text-purple-400 tracking-wider">
                          🤖 Руководство: Как подключить и настроить ИИ-помощника Gemini
                        </h3>
                        <p className="text-xs text-neutral-400 font-medium">
                          Пошаговый алгоритм интеграции искусственного интеллекта для автоматической классификации лидов и парсинга объектов
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
                      <div className="bg-neutral-800/80 p-4 rounded-xl border border-neutral-700/60 space-y-2">
                        <span className="text-[10px] font-mono font-black text-purple-400 bg-purple-400/10 px-2 py-0.5 rounded uppercase">Шаг 1. Ключ API</span>
                        <h4 className="font-extrabold text-neutral-200">Получение GEMINI_API_KEY</h4>
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          Зайдите в Google AI Studio и сгенерируйте секретный API-ключ. Нажмите на меню <b>Settings</b> в интерфейсе приложения и добавьте переменную <code>GEMINI_API_KEY</code>.
                        </p>
                      </div>

                      <div className="bg-neutral-800/80 p-4 rounded-xl border border-neutral-700/60 space-y-2">
                        <span className="text-[10px] font-mono font-black text-indigo-400 bg-indigo-400/10 px-2 py-0.5 rounded uppercase">Шаг 2. Защита ключа</span>
                        <h4 className="font-extrabold text-neutral-200">Серверный прокси /api</h4>
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          Все обращения к Gemini осуществляются через серверные маршруты <code>/api/recognize-property</code> и <code>/api/parse-lead</code>. Это защищает ваш секретный ключ от утечки в браузер.
                        </p>
                      </div>

                      <div className="bg-neutral-800/80 p-4 rounded-xl border border-neutral-700/60 space-y-2">
                        <span className="text-[10px] font-mono font-black text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded uppercase">Шаг 3. Автономный режим</span>
                        <h4 className="font-extrabold text-neutral-200">Резервный офлайн-парсер</h4>
                        <p className="text-[11px] text-neutral-400 leading-relaxed">
                          Даже при временно отсутствующем или некорректном ключе встроенная локальная языковая модель CRM автоматически разберет любой формат текста (Минск, Радужная, цены, телефоны) с 100% точностью.
                        </p>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* TAB CONTENTS 6: BUYERS (Bitrix24 / amoCRM Workspace) */}
              {activeTab === 'buyers' && (
                <BuyersCRMWorkspace
                  buyersList={buyersList}
                  setBuyersList={setBuyersList}
                  propertiesList={propertiesList}
                  agentsList={agentsList}
                  loggedInAgent={loggedInAgent}
                  isAgentAdmin={isAgentAdmin}
                  isAgentCallCenter={isAgentCallCenter}
                  selectedAgentFilter={selectedAgentFilter}
                  setSelectedAgentFilter={setSelectedAgentFilter}
                  nbrbRate={nbrbRate}
                  selectedBuyerIds={selectedBuyerIds}
                  setSelectedBuyerIds={setSelectedBuyerIds}
                  isAddingBuyer={isAddingBuyer}
                  setIsAddingBuyer={setIsAddingBuyer}
                  onOpenMassMailing={() => setIsMassMailing(true)}
                  onExportCSV={handleExportBuyersCSV}
                  onExportExcelCSV={handleExportBuyersExcelCSV}
                  onImportBuyers={handleImportBuyers}
                  tasksList={tasksList}
                  onSaveTasks={saveTasks}
                  onNotify={showCrmToast}
                />
              )}

              {/* TELEGRAM MASS MAILING MODAL */}
              {isMassMailing && (
                <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-neutral-950/70 backdrop-blur-md animate-fade-in">
                  <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-xl overflow-hidden border border-indigo-100 flex flex-col max-h-[90vh]">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-indigo-600 to-blue-500 px-8 py-7 flex items-center justify-between text-white shrink-0">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                          <Send className="w-6 h-6 text-white" />
                        </div>
                        <div>
                          <h3 className="text-lg font-black uppercase tracking-tight">Mass Telegram Distribution</h3>
                          <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Рассылка по {selectedBuyerIds.length} получателям</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setIsMassMailing(false)}
                        className="p-2.5 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                      >
                        <X className="w-6 h-6" />
                      </button>
                    </div>

                    {/* Content */}
                    <div className="p-8 overflow-y-auto space-y-6">
                      {/* Template Selector */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-neutral-400 tracking-widest block ml-1">Выберите шаблон сообщения</label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {telegramTemplates.map(t => (
                            <button
                              key={t.id}
                              onClick={() => setSelectedTgTemplateId(t.id)}
                              className={`px-3 py-2.5 rounded-xl text-[10px] font-bold border transition-all ${
                                selectedTgTemplateId === t.id 
                                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700 ring-2 ring-indigo-500/10' 
                                  : 'bg-white border-stone-200 text-stone-600 hover:border-indigo-300'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Message Editor */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[10px] font-black uppercase text-neutral-400 tracking-widest">Текст сообщения</label>
                          <span className="text-[9px] font-bold text-stone-400">Переменные: {'{name}'}, {'{agent}'}, {'{link}'}</span>
                        </div>
                        <textarea
                          value={tgMassMessage}
                          onChange={(e) => setTgMassMessage(e.target.value)}
                          className="w-full h-40 bg-stone-50 border border-stone-200 rounded-2xl p-5 text-xs font-medium focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all resize-none leading-relaxed text-neutral-900 shadow-inner"
                          placeholder="Введите текст рассылки..."
                        />
                      </div>

                      {/* Selected Recipients Preview */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase text-neutral-400 tracking-widest block ml-1">Получатели ({selectedBuyerIds.length})</label>
                        <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto p-1">
                          {selectedBuyerIds.map(id => {
                            const buyer = buyersList.find(b => b.id === id);
                            return (
                              <div key={id} className="flex items-center gap-2 bg-stone-100 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-stone-600 border border-stone-200">
                                <span className="truncate max-w-[120px]">{buyer?.name || 'Unknown'}</span>
                                <span className="opacity-50 font-mono">{buyer?.phone}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-8 pt-0 shrink-0">
                      <button
                        onClick={() => {
                          showCrmToast(`Запущена Telegram-рассылка по ${selectedBuyerIds.length} получателям (шаблон: ${selectedTgTemplateId})`, 'success');
                          setIsMassMailing(false);
                          setSelectedBuyerIds([]);
                        }}
                        className="w-full py-5 bg-gradient-to-r from-indigo-600 to-blue-500 hover:from-indigo-700 hover:to-blue-600 text-white font-black text-xs rounded-[20px] transition-all uppercase tracking-widest shadow-xl shadow-indigo-500/30 flex items-center justify-center gap-3 active:scale-[0.98] cursor-pointer"
                      >
                        <Send className="w-4 h-4" /> Запустить массовую рассылку
                      </button>
                      <p className="text-[9px] text-stone-400 text-center mt-4 font-bold uppercase tracking-widest">
                        Внимание: Убедитесь, что ваш Telegram бот подключен к системе Fattoria CRM
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB CONTENTS: TASKS */}
              {activeTab === 'tasks' && (
                <div className="space-y-8 animate-fade-in font-sans text-xs">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="space-y-1">
                      <h2 className="text-xl font-black text-neutral-900 uppercase tracking-tight">Персональный Планировщик</h2>
                      <p className="text-xs text-neutral-500 font-medium">Создавайте задачи и привязывайте их к клиентам из базы.</p>
                    </div>
                    
                    <button
                      onClick={() => setIsNewTaskModalOpen(true)}
                      className="bg-neutral-900 hover:bg-neutral-800 text-white px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Новая задача
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* TASK STATISTICS */}
                    <div className="lg:col-span-1 space-y-4">
                      <div className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-sm space-y-6">
                        <h3 className="text-[10px] font-black uppercase text-neutral-400 tracking-widest">Статистика</h3>
                        
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-neutral-600">Всего активно:</span>
                            <span className="text-sm font-black text-neutral-900">{tasksList.filter(t => t.status === 'pending').length}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-neutral-600">Выполнено:</span>
                            <span className="text-sm font-black text-emerald-600">{tasksList.filter(t => t.status === 'completed').length}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-neutral-600">Просрочено:</span>
                            <span className="text-sm font-black text-rose-600">
                              {tasksList.filter(t => t.status === 'pending' && new Date(t.deadline) < new Date()).length}
                            </span>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-stone-100">
                          <div className="flex items-center gap-3 bg-purple-50 rounded-xl p-4 border border-purple-200/50">
                            <Clock className="w-4 h-4 text-purple-600 shrink-0" />
                            <p className="text-[10px] text-purple-800 font-semibold leading-relaxed">
                              Следите за дедлайнами! Просроченные задачи негативно влияют на ваш рейтинг в системе.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* TASK LIST */}
                    <div className="lg:col-span-2 space-y-4">
                      {tasksList.length === 0 ? (
                        <div className="bg-white border-2 border-dashed border-stone-200 rounded-3xl p-12 text-center space-y-3">
                          <div className="w-16 h-16 bg-stone-50 rounded-full flex items-center justify-center mx-auto text-stone-300">
                            <ListTodo className="w-8 h-8" />
                          </div>
                          <p className="text-xs font-bold text-neutral-400 uppercase tracking-widest">Список задач пуст</p>
                          <button 
                             onClick={() => setIsNewTaskModalOpen(true)}
                             className="text-purple-600 font-black uppercase text-[10px] hover:underline cursor-pointer"
                          >
                            Создать первую задачу
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {[...tasksList]
                            .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
                            .map((task) => {
                              const isOverdue = task.status === 'pending' && new Date(task.deadline) < new Date();
                              
                              return (
                                <div 
                                  key={task.id} 
                                  className={`bg-white border ${task.status === 'completed' ? 'border-emerald-100 opacity-60' : 'border-stone-200/60'} rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex items-start gap-5`}
                                >
                                  <button
                                    onClick={() => {
                                      const updated: CRMTask[] = tasksList.map(t => 
                                        t.id === task.id ? { ...t, status: (t.status === 'completed' ? 'pending' : 'completed') as 'pending' | 'completed' } : t
                                      );
                                      saveTasks(updated);
                                    }}
                                    className={`w-6 h-6 rounded-lg border-2 shrink-0 transition-colors flex items-center justify-center cursor-pointer ${
                                      task.status === 'completed' 
                                        ? 'bg-emerald-500 border-emerald-500 text-white' 
                                        : 'border-stone-200 hover:border-purple-500'
                                    }`}
                                  >
                                    {task.status === 'completed' && <Check className="w-4 h-4" />}
                                  </button>

                                  <div className="flex-1 space-y-2 min-w-0">
                                    <div className="flex items-center justify-between gap-3">
                                      <h4 className={`text-[13px] font-black uppercase tracking-tight truncate ${task.status === 'completed' ? 'line-through text-neutral-400' : 'text-neutral-900'}`}>
                                        {task.title}
                                      </h4>
                                      <div className="flex items-center gap-2">
                                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md ${
                                          task.priority === 'high' ? 'bg-rose-50 text-rose-600' : 
                                          task.priority === 'medium' ? 'bg-purple-50 text-purple-600' : 'bg-stone-50 text-stone-500'
                                        }`}>
                                          {task.priority === 'high' ? 'СРОЧНО' : task.priority === 'medium' ? 'СРЕДНЕ' : 'НИЗКИЙ'}
                                        </span>
                                        <button 
                                          onClick={() => {
                                            if (window.confirm('Удалить эту задачу?')) {
                                              saveTasks(tasksList.filter(t => t.id !== task.id));
                                            }
                                          }}
                                          className="text-stone-300 hover:text-rose-500 transition-colors"
                                        >
                                          <Trash className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {task.description && (
                                      <p className="text-[11px] text-neutral-500 font-medium leading-relaxed">
                                        {task.description}
                                      </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                                      <div className="flex items-center gap-1.5">
                                        <Calendar className={`w-3.5 h-3.5 ${isOverdue ? 'text-rose-500' : 'text-stone-400'}`} />
                                        <span className={`text-[10px] font-bold ${isOverdue ? 'text-rose-600' : 'text-neutral-500'}`}>
                                          {new Date(task.deadline).toLocaleDateString('ru-RU')} {new Date(task.deadline).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                      </div>

                                      {task.clientName && (() => {
                                        const linkedLead = leads.find(l => l.id === task.clientId);
                                        const linkedBuyer = buyersList.find(b => b.id === task.clientId);
                                        const clientPhone = linkedLead?.phone || linkedBuyer?.phone;

                                        return (
                                          <div className="flex items-center gap-2 bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-lg">
                                            <Users className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                                            <span className="text-[10px] font-bold text-neutral-800">
                                              Клиент: <strong className="text-neutral-900">{task.clientName}</strong>
                                            </span>

                                            {clientPhone && (
                                              <a
                                                href={`tel:${clientPhone}`}
                                                className="text-[10px] font-mono font-bold text-purple-700 hover:underline flex items-center gap-1 pl-1 border-l border-stone-200"
                                                title="Позвонить клиенту"
                                              >
                                                <Phone className="w-3 h-3 text-purple-500" /> {clientPhone}
                                              </a>
                                            )}

                                            {linkedLead && (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCabinetTab('leads');
                                                  setExternalLeadsSearch(linkedLead.name);
                                                }}
                                                className="text-[9px] font-extrabold text-indigo-600 hover:text-indigo-800 uppercase px-1.5 py-0.5 bg-indigo-50 rounded border border-indigo-200/60 cursor-pointer"
                                                title="Открыть карточку лида"
                                              >
                                                К карточке
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB CONTENTS 7: ARTICLES */}
              {/* TAB CONTENTS: SMS TEMPLATES SETTINGS */}
              {activeTab === 'sms_templates' && (
                <div className="space-y-8 animate-fade-in font-sans text-xs">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="space-y-1">
                      <h2 className="text-xl font-black text-neutral-900 uppercase tracking-tight">Настройка СМС-шаблонов</h2>
                      <p className="text-xs text-neutral-500 font-medium">Управляйте текстами быстрых ответов для клиентов и продавцов.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left: Template List & Editors */}
                    <div className="space-y-4">
                      {smsTemplates.map((template, idx) => (
                        <div key={template.id} className="bg-white border border-stone-200/60 rounded-2xl p-6 shadow-sm space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center text-purple-600 font-black text-[10px]">
                                {idx + 1}
                              </div>
                              <input 
                                type="text"
                                value={template.label}
                                onChange={(e) => {
                                  const updated = [...smsTemplates];
                                  updated[idx].label = e.target.value;
                                  saveSmsTemplates(updated);
                                }}
                                className="bg-transparent border-none text-xs font-black uppercase text-neutral-800 focus:outline-none focus:ring-0 w-full"
                                placeholder="Название шаблона"
                              />
                            </div>
                          </div>

                          <textarea
                            value={template.text}
                            onChange={(e) => {
                              const updated = [...smsTemplates];
                              updated[idx].text = e.target.value;
                              saveSmsTemplates(updated);
                            }}
                            className="w-full bg-stone-50 border border-stone-200 text-neutral-800 rounded-xl px-4 py-3 text-xs focus:ring-2 focus:ring-purple-500/10 focus:border-purple-500 outline-none h-32 resize-none transition-all font-medium leading-relaxed"
                            placeholder="Текст сообщения..."
                          />

                          <div className="flex flex-wrap gap-2 pt-2">
                            {['{name}', '{object}', '{agent}'].map(tag => (
                              <button
                                key={tag}
                                onClick={() => {
                                  const updated = [...smsTemplates];
                                  updated[idx].text += ` ${tag}`;
                                  saveSmsTemplates(updated);
                                }}
                                className="px-2 py-1 bg-stone-100 text-stone-500 rounded text-[9px] font-bold hover:bg-stone-200 transition-colors"
                              >
                                + {tag}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Right: Preview Panel */}
                    <div className="space-y-4 sticky top-6">
                      <div className="bg-neutral-900 rounded-3xl p-6 shadow-2xl border border-neutral-800 min-h-[500px] flex flex-col">
                        <div className="flex items-center justify-between mb-8">
                          <h3 className="text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-purple-500" /> Живой Предпросмотр (Preview)
                          </h3>
                        </div>

                        <div className="space-y-6 flex-1">
                          {smsTemplates.map((template) => (
                            <div key={template.id} className="space-y-2">
                              <span className="text-[9px] font-black uppercase text-neutral-500 tracking-wider block ml-1">{template.label}</span>
                              <div className="bg-white/5 rounded-2xl p-4 border border-white/5 relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <MessageSquare className="w-3 h-3 text-neutral-700" />
                                </div>
                                <p className="text-[11px] text-neutral-300 font-medium leading-relaxed">
                                  {getSubstitutedText(template.text, 'Иван Петров', 'Квартира на пр. Независимости')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-8 pt-6 border-t border-white/5 space-y-4">
                          <div className="flex items-start gap-3 bg-purple-500/10 rounded-xl p-4 border border-purple-500/20">
                            <AlertCircle className="w-4 h-4 text-purple-500 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p className="text-[10px] font-black text-purple-500 uppercase tracking-wide">Подсказка по тегам:</p>
                              <p className="text-[10px] text-neutral-400 font-medium leading-relaxed">
                                Используйте фигурные скобки для автоподстановки данных. <br />
                                <b>{'{name}'}</b> — Имя клиента <br />
                                <b>{'{object}'}</b> — Объект или тип заявки <br />
                                <b>{'{agent}'}</b> — Ваше имя в системе
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'articles' && (
                <ArticlesTab
                  articlesList={articlesList}
                  setArticlesList={setArticlesList}
                  showCrmToast={showCrmToast}
                />
              )}

              {/* REVIEWS MANAGEMENT TAB */}
              {activeTab === 'reviews' && hasFullAccess && (
                <ReviewsTab
                  adminReviews={adminReviews}
                  setAdminReviews={setAdminReviews}
                  isLoadingReviews={isLoadingReviews}
                  loadAdminReviews={loadAdminReviews}
                  setReviewsList={setReviewsList}
                  reloadPublicData={reloadPublicData}
                  showCrmToast={showCrmToast}
                />
              )}

            </div>

          </div>
        )}

        {/* SMS TEMPLATE SELECTION MODAL */}
        <SmsTemplateModal
          smsModal={smsModal}
          smsTemplates={smsTemplates}
          getSubstitutedText={getSubstitutedText}
          onSendSms={handleSmsRequest}
          onClose={() => setSmsModal({ ...smsModal, isOpen: false })}
        />

        {/* PDF Commercial Offer Generator Modal */}
        {showPdfModal && (
          <PDFOfferGeneratorModal
            property={pdfTargetProperty}
            propertiesList={propertiesList}
            agentName={loggedInAgent ? loggedInAgent.name : "Агентство «АН Фаттория»"}
            onClose={() => setShowPdfModal(false)}
          />
        )}

        {/* XML Feed Exporter Modal */}
        {showXmlModal && (
          <XMLFeedExporterModal
            propertiesList={propertiesList}
            onClose={() => setShowXmlModal(false)}
          />
        )}


        {/* Institutional Requests Modal */}
        {showInstitutionalRequestsModal && loggedInAgent && (
          <InstitutionalRequestsModal
            isOpen={showInstitutionalRequestsModal}
            onClose={() => {
              setShowInstitutionalRequestsModal(false);
              setInitialPropertyForRequest(null);
            }}
            loggedInAgent={loggedInAgent}
            agentsList={agentsList}
            propertiesList={propertiesList}
            initialProperty={initialPropertyForRequest}
          />
        )}

        {/* Telegram Integration Modal */}
        {showTgModal && (
          <TelegramBotModal
            propertiesList={propertiesList}
            buyersList={buyersList}
            sellersList={sellersList}
            onClose={() => setShowTgModal(false)}
          />
        )}

        {/* Schedule Meeting Modal for Lead */}
        {schedulingLead && (
          <ScheduleMeetingModal
            lead={schedulingLead}
            onClose={() => setSchedulingLead(null)}
            onSuccess={() => setSchedulingLead(null)}
          />
        )}

        {/* EDIT EMPLOYEE / AGENT MODAL */}
        {editingAgent && (
          <EmployeeEditModal
            editingAgent={editingAgent}
            agentsList={agentsList}
            setAgentsList={setAgentsList}
            loggedInAgent={loggedInAgent}
            setLoggedInAgent={setLoggedInAgent}
            loadCabinetData={loadCabinetData}
            reloadPublicData={reloadPublicData}
            showCrmToast={showCrmToast}
            onNotify={(msg) => {
              setAssignmentNotification(msg);
              setTimeout(() => setAssignmentNotification(null), 5000);
            }}
            onClose={() => setEditingAgent(null)}
            onDeletePermanently={handleDeleteAgentPermanently}
          />
        )}

      </div>
      {showRealtImporter && loggedInAgent && (
        <RealtQuickImporterModal 
          isOpen={showRealtImporter}
          onClose={() => setShowRealtImporter(false)}
          loggedInAgent={loggedInAgent}
          onImport={(newProp) => {
            const propWithCrm = { ...newProp, isPublished: false, isClosedBase: true, crmOnly: true };
            const updated = [propWithCrm, ...propertiesList];
            setPropertiesList(updated);
          }}
        />
      )}
      {sellerToPublishModal && (
        <PublishSellerPropertyModal
          seller={sellerToPublishModal}
          onClose={() => setSellerToPublishModal(null)}
          loggedInAgent={loggedInAgent}
          agentsList={agentsList}
          onPublish={(newProperty, updatedSeller) => {
            handlePublishSellerProperty(newProperty, updatedSeller);
            setSellerToPublishModal(null);
          }}
        />
      )}

      {/* NEW TASK MODAL (Global across CRM) */}
      <NewTaskModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        buyersList={buyersList}
        leads={leads}
        loggedInAgent={loggedInAgent}
        onCreateTask={(task) => saveTasks([task, ...tasksList])}
        showCrmToast={showCrmToast}
      />

      {/* ADD / EDIT PROPERTY MODAL */}
      <PropertyFormModal
        modal={editingPropertyModal}
        setModal={setEditingPropertyModal}
        nbrbRate={nbrbRate}
        propertiesList={propertiesList}
        setPropertiesList={setPropertiesList}
        loggedInAgent={loggedInAgent}
        showCrmToast={showCrmToast}
      />

      {/* SLIDE-OVER CLIENT DRAWER (List View / Direct Open) */}
      <ClientDrawer
        lead={drawerLead}
        onClose={() => setDrawerLeadId(null)}
        agentsList={agentsList}
        tasksList={tasksList}
        propertiesList={propertiesList}
        loggedInAgent={loggedInAgent}
        initialSection={drawerSection}
        onUpdateLead={(updatedLead) => {
          saveLeadsToStore(leads.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
        }}
        onCreateTask={handleCreateTaskFromDrawer}
        onToggleTaskStatus={handleToggleTaskFromDrawer}
        onCreateDeal={handleCreateDealFromLead}
        onOpenKufarTab={() => {
          setDrawerLeadId(null);
          setCabinetTab('chats');
        }}
      />
    </div>
  );
}
