import crypto from 'node:crypto';
import {
  KufarApiClient,
  KufarAuthError,
  type KufarApiMessage,
  type KufarConversationSummary,
} from './kufarApiClient';
import { getKufarCredentials } from './kufarAuthConfig';
import { sendKufarAutoReply } from './kufarAutoReply';
import { upsertBuyerFromKufarChat } from './kufarBuyerSync';
import { syncKufarIncomingMessage, type SyncKufarPayload } from './kufarChatsStore';
import { extractBelarusPhone, extractKufarAdId } from './kufarUtils';
import type { KufarSyncSummary } from './kufarLiveSync';

const globalForHttpSync = globalThis as unknown as {
  __kufarHttpSyncPromise?: Promise<KufarSyncSummary & { mode: 'http_api' }>;
};

function normalizeIsoDate(raw?: string | null): string {
  if (!raw) return new Date().toISOString();
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return new Date().toISOString();
  return new Date(parsed).toISOString();
}

function resolveSender(
  msg: KufarApiMessage,
  partnerId: number | string | null | undefined
): 'client' | 'agent' {
  if (
    partnerId !== undefined &&
    partnerId !== null &&
    msg.sender_id !== undefined &&
    msg.sender_id !== null
  ) {
    return String(msg.sender_id) === String(partnerId) ? 'client' : 'agent';
  }
  return 'client';
}

function buildFallbackMessageId(
  chatId: string,
  sender: 'client' | 'agent',
  createdAt: string,
  text: string
): string {
  const hash = crypto
    .createHash('sha1')
    .update(`${chatId}::${sender}::${createdAt}::${text.trim()}`)
    .digest('hex')
    .slice(0, 16);
  return `kf-${chatId}-${hash}`;
}

function mapApiMessageToPayload(
  conv: KufarConversationSummary,
  msg: KufarApiMessage,
  partnerId: number | string | null | undefined,
  adIdRaw: number | string | null | undefined,
  adLinkRaw: string | null | undefined,
  subjectRaw: string | null | undefined,
  partnerNameRaw: string | null | undefined
): SyncKufarPayload | null {
  const text = String(msg.text || '').trim();
  if (!text) return null;

  const conversationId = String(conv.conversation_id || '').trim();
  if (!conversationId) return null;

  const chatId = `kufar-${conversationId}`;
  const sender = resolveSender(msg, partnerId);
  const createdAt = normalizeIsoDate(msg.date);

  const adUrl = (adLinkRaw || '').trim() || undefined;
  const kufarAdId =
    (adIdRaw !== undefined && adIdRaw !== null && String(adIdRaw).trim()) ||
    extractKufarAdId(adUrl) ||
    extractKufarAdId(text) ||
    undefined;
  const finalAdUrl = adUrl || (kufarAdId ? `https://www.kufar.by/item/${kufarAdId}` : undefined);

  const clientName = (partnerNameRaw || 'Клиент Kufar').trim() || 'Клиент Kufar';
  const adTitle = (subjectRaw || '').trim() || undefined;

  const externalMessageId = msg.message_id
    ? `kf-${conversationId}-${String(msg.message_id).trim()}`
    : buildFallbackMessageId(chatId, sender, createdAt, text);

  const clientPhone = sender === 'client' ? extractBelarusPhone(text) || undefined : undefined;

  return {
    chatId,
    kufarAdId,
    adUrl: finalAdUrl,
    adTitle,
    clientName,
    ...(clientPhone ? { client_phone: clientPhone } : {}),
    sender,
    text,
    createdAt,
    externalMessageId,
  };
}

async function runHttpSyncInternal(): Promise<KufarSyncSummary & { mode: 'http_api' }> {
  const { login, password } = getKufarCredentials();
  if (!login || !password) {
    throw new Error('Укажите KUFAR_LOGIN и KUFAR_PASSWORD в файле .env.');
  }

  const client = new KufarApiClient({ login, password });
  const listResp = await client.getConversations(30, 0);
  const conversations = Array.isArray(listResp?.conversations) ? listResp.conversations : [];
  const totalDialogs = conversations.length;

  const payloads: SyncKufarPayload[] = [];
  const seenIds = new Set<string>();

  for (const conv of conversations) {
    const convId = String(conv?.conversation_id || '').trim();
    if (!convId) continue;

    try {
      let detail = await client.getConversationMessages(convId, 50, 0);
      if (!Array.isArray(detail?.messages) || detail.messages.length === 0) {
        const fullConv = await client.getConversation(convId).catch(() => null);
        if (fullConv && Array.isArray(fullConv.messages) && fullConv.messages.length > 0) {
          detail = fullConv;
        }
      }

      const messages = Array.isArray(detail?.messages) ? detail.messages : [];
      const partnerId = detail?.partner_id ?? conv.partner_id;
      const adId = detail?.ad_id ?? conv.ad_id;
      const adLink = detail?.ad_link ?? conv.ad_link;
      const subject = detail?.subject ?? conv.subject;
      const partnerName = detail?.partner_name ?? conv.partner_name;

      for (const m of messages) {
        const mapped = mapApiMessageToPayload(
          conv,
          m,
          partnerId,
          adId,
          adLink,
          subject,
          partnerName
        );
        if (!mapped) continue;
        const dedupKey = mapped.externalMessageId || `${mapped.chatId}:${mapped.createdAt}:${mapped.text}`;
        if (!seenIds.has(dedupKey)) {
          seenIds.add(dedupKey);
          payloads.push(mapped);
        }
      }
    } catch (err: any) {
      if (err instanceof KufarAuthError) {
        throw err;
      }
      console.warn(
        `[kufarHttpSync] Ошибка чтения диалога ${convId}:`,
        client.sanitizeText(err?.message || String(err))
      );
    }
  }

  payloads.sort((a, b) => Date.parse(a.createdAt || '') - Date.parse(b.createdAt || ''));

  const chatsWithAgentHistory = new Set<string>();
  for (const p of payloads) {
    if (p.sender === 'agent' && p.chatId) {
      chatsWithAgentHistory.add(p.chatId);
    }
  }

  const touchedChatIds = new Set<string>();
  let processed = 0;
  let createdChats = 0;
  for (const item of payloads) {
    const res = await syncKufarIncomingMessage(item);
    if (!res.duplicated) {
      processed++;
      if (
        res.message.sender === 'client' &&
        (res.createdChat || !res.chat.auto_reply_sent) &&
        !chatsWithAgentHistory.has(res.chat.id)
      ) {
        const autoReplyRes = await sendKufarAutoReply(res.chat.id, res.chat.client_name);
        if (autoReplyRes.sent || autoReplyRes.alreadySent) {
          res.chat.auto_reply_sent = true;
        }
      }
    }
    if (!res.duplicated || res.chat.client_phone) {
      touchedChatIds.add(res.chat.id);
    }
    if (res.createdChat) createdChats++;
  }

  let buyersCreated = 0;
  for (const chatId of touchedChatIds) {
    const buyerRes = await upsertBuyerFromKufarChat(chatId);
    if (buyerRes.created) buyersCreated++;
  }

  return {
    ok: true,
    mode: 'http_api',
    totalDialogs,
    processed,
    createdChats,
    message:
      processed > 0 || buyersCreated > 0
        ? `Загружено новых сообщений (HTTP API): ${processed}, новых чатов: ${createdChats}${buyersCreated > 0 ? `, добавлено в базу покупателей: ${buyersCreated}` : ''}`
        : `Синхронизировано через HTTP API (диалогов на Kufar: ${totalDialogs}, новых сообщений нет)`,
  };
}

export async function syncKufarChatsViaHttpApi(): Promise<KufarSyncSummary & { mode: 'http_api' }> {
  if (globalForHttpSync.__kufarHttpSyncPromise) {
    return globalForHttpSync.__kufarHttpSyncPromise;
  }

  globalForHttpSync.__kufarHttpSyncPromise = runHttpSyncInternal().finally(() => {
    globalForHttpSync.__kufarHttpSyncPromise = undefined;
  });

  return globalForHttpSync.__kufarHttpSyncPromise;
}
