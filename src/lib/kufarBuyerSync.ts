import { isSamePersonName } from './agentUtils';
import { execute, isDbMockMode, query, queryOne } from './db';
import { getKufarChatWithMessages } from './kufarChatsStore';
import { extractBelarusPhone, findMatchingPropertyForKufar } from './kufarUtils';
import { getMockStore } from './mockStore';
import { getAgents, getProperties } from './repository';
import type { Buyer, KufarChat, KufarMessage, Property } from '../types';

const KUFAR_HISTORY_MARKER = 'История переписки Kufar:';
const KUFAR_HEADER_MARKER = '[Kufar]';

function getPhoneKey9(phone: string | null | undefined): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 9) return digits;
  return digits.slice(-9);
}

function formatMessageTimeShort(raw?: string | null): string {
  if (!raw) return '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatSenderLabel(sender: KufarMessage['sender'], clientName: string): string {
  if (sender === 'system') return 'Автоответ CRM';
  if (sender === 'agent') return 'Менеджер';
  return clientName || 'Клиент';
}

export function buildKufarBuyerComment(opts: {
  chat: KufarChat;
  messages: KufarMessage[];
  matchedProperty: Partial<Property> | null;
}): string {
  const { chat, messages, matchedProperty } = opts;

  const objectTitle =
    matchedProperty?.title ||
    chat.ad_title ||
    (chat.kufar_ad_id ? `Объявление Kufar #${chat.kufar_ad_id}` : 'Обращение с Kufar');

  const priceParts: string[] = [];
  if (matchedProperty?.priceUSD && Number(matchedProperty.priceUSD) > 0) {
    priceParts.push(`$${Number(matchedProperty.priceUSD).toLocaleString('ru-RU')}`);
  }
  if (matchedProperty?.priceBYN && Number(matchedProperty.priceBYN) > 0) {
    priceParts.push(`${Number(matchedProperty.priceBYN).toLocaleString('ru-RU')} BYN`);
  }

  const realtorName = matchedProperty?.assignedAgentName || matchedProperty?.agentName || '';
  const objectUrl = matchedProperty?.slug
    ? `https://fattoria.by/object/${matchedProperty.slug}`
    : matchedProperty?.id
      ? `https://fattoria.by/object/${matchedProperty.id}`
      : chat.kufar_ad_id
        ? `https://www.kufar.by/item/${chat.kufar_ad_id}`
        : '';

  const headerLines = [
    `${KUFAR_HEADER_MARKER} Объект: ${objectTitle}${priceParts.length ? ` (${priceParts.join(' / ')})` : ''}`,
    matchedProperty?.address ? `Адрес: ${matchedProperty.address}` : '',
    realtorName ? `Риэлтер по объекту: ${realtorName}` : '',
    objectUrl ? `Ссылка: ${objectUrl}` : '',
  ].filter(Boolean);

  const historyLines = messages.map((m) => {
    const time = formatMessageTimeShort(m.created_at);
    const label = formatSenderLabel(m.sender, chat.client_name);
    const clean = String(m.text || '').replace(/\s+/g, ' ').trim();
    return `• ${time ? `[${time}] ` : ''}${label}: ${clean}`;
  });

  if (historyLines.length === 0 && chat.last_message) {
    historyLines.push(`• ${chat.client_name || 'Клиент'}: ${chat.last_message}`);
  }

  return `${headerLines.join('\n')}\n\n${KUFAR_HISTORY_MARKER}\n${historyLines.join('\n')}`;
}

function mergePreferencesWithKufarBlock(existingPrefs: string, newKufarBlock: string): string {
  const existing = String(existingPrefs || '').trim();
  if (!existing) return newKufarBlock;

  const headerIdx = existing.indexOf(KUFAR_HEADER_MARKER);
  if (headerIdx !== -1) {
    // Сохраняем ручные заметки, добавленные до блока [Kufar], и обновляем сам блок переписки
    const manualPrefix = existing.slice(0, headerIdx).trim();
    return manualPrefix ? `${manualPrefix}\n\n${newKufarBlock}` : newKufarBlock;
  }

  return `${existing}\n\n${newKufarBlock}`;
}

function detectBuyerPhoneFromChat(chat: KufarChat, messages: KufarMessage[]): string | null {
  if (chat.client_phone) {
    const normalized = extractBelarusPhone(chat.client_phone);
    return normalized || chat.client_phone.trim();
  }
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender === 'client') {
      const found = extractBelarusPhone(messages[i].text);
      if (found) return found;
    }
  }
  if (chat.last_message) {
    return extractBelarusPhone(chat.last_message);
  }
  return null;
}

function parseTagsJson(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x));
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x));
    } catch {
      return [];
    }
  }
  return [];
}

export interface UpsertBuyerFromKufarResult {
  created: boolean;
  updated: boolean;
  skippedReason?: string;
  buyerId?: string;
}

const globalForBuyerSync = globalThis as unknown as {
  __kufarBuyerSyncInFlight?: Map<string, Promise<UpsertBuyerFromKufarResult>>;
};

function getBuyerSyncInFlight(): Map<string, Promise<UpsertBuyerFromKufarResult>> {
  if (!globalForBuyerSync.__kufarBuyerSyncInFlight) {
    globalForBuyerSync.__kufarBuyerSyncInFlight = new Map();
  }
  return globalForBuyerSync.__kufarBuyerSyncInFlight;
}

async function runUpsertBuyerFromKufarChat(chatId: string): Promise<UpsertBuyerFromKufarResult> {
  const cleanChatId = String(chatId || '').trim();
  if (!cleanChatId) {
    return { created: false, updated: false, skippedReason: 'empty_chat_id' };
  }

  try {
    const bundle = await getKufarChatWithMessages(cleanChatId);
    if (!bundle) {
      return { created: false, updated: false, skippedReason: 'chat_not_found' };
    }

    const { chat, messages, matchedProperty: dbMatched } = bundle;
    const phone = detectBuyerPhoneFromChat(chat, messages);
    if (!phone) {
      return { created: false, updated: false, skippedReason: 'no_phone' };
    }

    const phoneKey9 = getPhoneKey9(phone);
    if (!phoneKey9) {
      return { created: false, updated: false, skippedReason: 'invalid_phone' };
    }

    // Ищем максимально полную информацию об объекте из каталога (или из dbMatched)
    const allProperties = await getProperties().catch(() => []);
    const matchedFromCatalog = findMatchingPropertyForKufar(
      chat.kufar_ad_id,
      chat.ad_title,
      messages.map((m) => m.text),
      allProperties
    );
    const matchedProperty: Partial<Property> | null = matchedFromCatalog || dbMatched || null;

    // Определяем ответственного риэлтера (ID + ФИО)
    let assignedAgentId: string | undefined = matchedProperty?.assignedAgentId || undefined;
    let assignedAgentName: string | undefined =
      matchedProperty?.assignedAgentName || matchedProperty?.agentName || undefined;

    if (!assignedAgentId && assignedAgentName) {
      const agents = await getAgents().catch(() => []);
      const foundAgent = agents.find((a) => isSamePersonName(a.name, assignedAgentName));
      if (foundAgent) {
        assignedAgentId = foundAgent.id;
        assignedAgentName = foundAgent.name;
      }
    }

    const budgetBYN = Number(matchedProperty?.priceBYN || 0);
    const budgetUSD =
      matchedProperty?.priceUSD && Number(matchedProperty.priceUSD) > 0
        ? Number(matchedProperty.priceUSD)
        : undefined;

    const kufarComment = buildKufarBuyerComment({
      chat,
      messages,
      matchedProperty,
    });

    const baseTags = [
      'Kufar',
      chat.kufar_ad_id ? `ad:${chat.kufar_ad_id}` : '',
      `chat:${cleanChatId}`,
    ].filter(Boolean);

    // Если в БД у чата не был записан телефон, но он найден в переписке — обновим kufar_chats.client_phone
    if (!chat.client_phone && phone) {
      if (isDbMockMode()) {
        // В mock mode клиентский объект обновится при следующем чтении, но оставим чистым
      } else {
        await execute(
          `UPDATE kufar_chats SET client_phone = COALESCE(client_phone, ?) WHERE id = ?`,
          [phone, cleanChatId]
        ).catch(() => {});
      }
    }

    if (isDbMockMode()) {
      const store = getMockStore();
      const existingIdx = store.buyers.findIndex((b) => {
        const bKey9 = getPhoneKey9(b.phone);
        if (bKey9 && bKey9 === phoneKey9) return true;
        return Array.isArray(b.tags) && b.tags.includes(`chat:${cleanChatId}`);
      });

      if (existingIdx !== -1) {
        const existing = store.buyers[existingIdx];
        const mergedTags = Array.from(new Set([...(existing.tags || []), ...baseTags]));
        const nextPrefs = mergePreferencesWithKufarBlock(existing.preferences || '', kufarComment);
        const changed =
          nextPrefs !== existing.preferences ||
          mergedTags.length !== (existing.tags || []).length ||
          (!existing.budgetBYN && budgetBYN > 0);

        if (!changed) {
          return { created: false, updated: false, buyerId: existing.id };
        }

        store.buyers[existingIdx] = {
          ...existing,
          budgetBYN: existing.budgetBYN || budgetBYN,
          budgetUSD: existing.budgetUSD ?? budgetUSD,
          preferences: nextPrefs,
          assignedAgentId: existing.assignedAgentId || assignedAgentId,
          assignedAgentName: existing.assignedAgentName || assignedAgentName,
          prefType: existing.prefType || matchedProperty?.type,
          prefRooms: existing.prefRooms ?? matchedProperty?.rooms,
          prefDistrict: existing.prefDistrict || matchedProperty?.district,
          tags: mergedTags,
        };
        return { created: false, updated: true, buyerId: existing.id };
      }

      const newBuyer: Buyer = {
        id: `buyer-kufar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: chat.client_name || 'Клиент Kufar',
        phone,
        budgetBYN,
        budgetUSD,
        preferences: kufarComment,
        registeredBy: 'Kufar (авто)',
        assignedAgentId,
        assignedAgentName,
        status: 'searching',
        dateAdded: new Date().toLocaleDateString('ru-RU'),
        prefType: matchedProperty?.type,
        prefRooms: matchedProperty?.rooms,
        prefDistrict: matchedProperty?.district,
        tags: baseTags,
        isPublicApproved: false,
        isPublishedOnSite: false,
        crmOnly: true,
      };
      store.buyers.unshift(newBuyer);
      console.log(`[KufarBuyerSync] Автоматически добавлен покупатель ${newBuyer.name} (${phone})`);
      return { created: true, updated: false, buyerId: newBuyer.id };
    }

    // MySQL path: ищем по последним 4 цифрам номера или по тегу chat:<chatId> и точно сверяем 9 цифр в JS (совместимо с MySQL 5.7 / 8.0 / MariaDB)
    const candidates = await query<any>(
      `SELECT id, name, phone, budgetBYN, budgetUSD, preferences, assignedAgentId, assignedAgentName, prefType, prefRooms, prefDistrict, tags
       FROM buyers
       WHERE phone LIKE ? OR tags LIKE ?
       LIMIT 25`,
      [`%${phoneKey9.slice(-4)}%`, `%chat:${cleanChatId}%`]
    );
    const matchedBuyerRow =
      candidates.find((row) => {
        if (getPhoneKey9(row.phone) === phoneKey9) return true;
        const rowTags = parseTagsJson(row.tags);
        return rowTags.includes(`chat:${cleanChatId}`);
      }) || null;

    if (matchedBuyerRow) {
      const existingTags = parseTagsJson(matchedBuyerRow.tags);
      const mergedTags = Array.from(new Set([...existingTags, ...baseTags]));
      const nextPrefs = mergePreferencesWithKufarBlock(
        String(matchedBuyerRow.preferences || ''),
        kufarComment
      );
      const nextBudgetBYN =
        Number(matchedBuyerRow.budgetBYN || 0) > 0 ? Number(matchedBuyerRow.budgetBYN) : budgetBYN;
      const nextBudgetUSD = matchedBuyerRow.budgetUSD
        ? Number(matchedBuyerRow.budgetUSD)
        : budgetUSD ?? null;

      await execute(
        `UPDATE buyers
         SET budgetBYN = ?,
             budgetUSD = ?,
             preferences = ?,
             assignedAgentId = COALESCE(assignedAgentId, ?),
             assignedAgentName = COALESCE(assignedAgentName, ?),
             prefType = COALESCE(prefType, ?),
             prefRooms = COALESCE(prefRooms, ?),
             prefDistrict = COALESCE(prefDistrict, ?),
             tags = ?
         WHERE id = ?`,
        [
          nextBudgetBYN,
          nextBudgetUSD,
          nextPrefs,
          assignedAgentId ?? null,
          assignedAgentName ?? null,
          matchedProperty?.type ?? null,
          matchedProperty?.rooms ?? null,
          matchedProperty?.district ?? null,
          JSON.stringify(mergedTags),
          matchedBuyerRow.id,
        ]
      );

      return { created: false, updated: true, buyerId: matchedBuyerRow.id };
    }

    const newBuyerId = `buyer-kufar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const dateAdded = new Date().toLocaleDateString('ru-RU');

    await execute(
      `INSERT INTO buyers (
        id, name, phone, budgetBYN, budgetUSD, preferences, registeredBy,
        assignedAgentId, assignedAgentName, status, dateAdded, prefType,
        prefRooms, prefDistrict, tags, isPublicApproved, isPublishedOnSite, crmOnly
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newBuyerId,
        chat.client_name || 'Клиент Kufar',
        phone,
        budgetBYN,
        budgetUSD ?? null,
        kufarComment,
        'Kufar (авто)',
        assignedAgentId ?? null,
        assignedAgentName ?? null,
        'searching',
        dateAdded,
        matchedProperty?.type ?? null,
        matchedProperty?.rooms ?? null,
        matchedProperty?.district ?? null,
        JSON.stringify(baseTags),
        0,
        0,
        1,
      ]
    );

    console.log(`[KufarBuyerSync] Автоматически добавлен покупатель ${chat.client_name} (${phone})`);
    return { created: true, updated: false, buyerId: newBuyerId };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[KufarBuyerSync] Ошибка синхронизации покупателя для ${cleanChatId}:`, msg);
    return { created: false, updated: false, skippedReason: msg };
  }
}

export async function upsertBuyerFromKufarChat(
  chatId: string
): Promise<UpsertBuyerFromKufarResult> {
  const cleanChatId = String(chatId || '').trim();
  const inFlight = getBuyerSyncInFlight();
  const existing = inFlight.get(cleanChatId);
  if (existing) return existing;

  const promise = runUpsertBuyerFromKufarChat(cleanChatId).finally(() => {
    inFlight.delete(cleanChatId);
  });
  inFlight.set(cleanChatId, promise);
  return promise;
}
