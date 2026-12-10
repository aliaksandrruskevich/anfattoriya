import { isDbMockMode } from './db';
import { KufarApiClient } from './kufarApiClient';
import { getKufarCredentials } from './kufarAuthConfig';
import {
  ensureKufarAutoReplySchema,
  getKufarChatWithMessages,
  replyToKufarChat,
} from './kufarChatsStore';

export const KUFAR_FIRST_MESSAGE_AUTO_REPLY =
  'Здравствуйте! Благодарим за обращение в наше агентство. Для того чтобы организовать просмотр объекта, просим вас оставить ваш контактный номер телефона. Наш риэлтер свяжется с вами в ближайшее время, согласует удобные дату и время просмотра и обсудит все детали встречи.\n\nКроме того, мы предлагаем вам профессиональную помощь в подборе недвижимости: учтём ваши пожелания и бюджет и предложим наиболее подходящие варианты.\n\nС уважением, команда агентства.';

export interface SendKufarAutoReplyResult {
  sent: boolean;
  skipped?: boolean;
  alreadySent?: boolean;
  deliveredToKufar?: boolean;
  externalMessageId?: string;
  error?: string;
}

const globalForAutoReply = globalThis as unknown as {
  __kufarAutoReplyInFlight?: Map<string, Promise<SendKufarAutoReplyResult>>;
  __kufarAutoReplyClient?: KufarApiClient;
};

function getInFlightMap(): Map<string, Promise<SendKufarAutoReplyResult>> {
  if (!globalForAutoReply.__kufarAutoReplyInFlight) {
    globalForAutoReply.__kufarAutoReplyInFlight = new Map();
  }
  return globalForAutoReply.__kufarAutoReplyInFlight;
}

function getAutoReplyKufarClient(): KufarApiClient {
  const { login, password } = getKufarCredentials();
  if (!globalForAutoReply.__kufarAutoReplyClient) {
    globalForAutoReply.__kufarAutoReplyClient = new KufarApiClient({ login, password });
  }
  return globalForAutoReply.__kufarAutoReplyClient;
}

async function runSendKufarAutoReply(
  chatId: string,
  clientName: string
): Promise<SendKufarAutoReplyResult> {
  const cleanChatId = String(chatId || '').trim();
  const cleanClientName = String(clientName || '').trim() || 'Клиент Kufar';

  if (!cleanChatId) {
    return { sent: false, skipped: true, error: 'chatId is required' };
  }

  try {
    await ensureKufarAutoReplySchema();

    const chatBundle = await getKufarChatWithMessages(cleanChatId);
    if (!chatBundle) {
      return { sent: false, skipped: true, error: `Chat ${cleanChatId} not found` };
    }

    if (chatBundle.chat.auto_reply_sent) {
      return {
        sent: false,
        skipped: true,
        alreadySent: true,
      };
    }

    // Дополнительная защита: если в сообщениях уже сохранено точно такое же автоответное сообщение
    const alreadyHasTemplate = chatBundle.messages.some(
      (m) =>
        (m.sender === 'system' || m.sender === 'agent') &&
        m.text.trim() === KUFAR_FIRST_MESSAGE_AUTO_REPLY.trim()
    );
    if (alreadyHasTemplate) {
      return {
        sent: false,
        skipped: true,
        alreadySent: true,
      };
    }

    console.log('[AutoReply] Sending to chat:', cleanChatId);

    let deliveredToKufar = false;
    let externalMessageId: string | undefined;

    const isRealKufarChat =
      cleanChatId.startsWith('kufar-') && !cleanChatId.startsWith('kufar-chat-10');
    const { login, password } = getKufarCredentials();

    if (isRealKufarChat && login && password) {
      const rawConversationId = cleanChatId.slice('kufar-'.length);
      const client = getAutoReplyKufarClient();
      const sendRes = await client.sendMessage(
        rawConversationId,
        KUFAR_FIRST_MESSAGE_AUTO_REPLY
      );
      deliveredToKufar = true;
      if (sendRes?.message_id) {
        externalMessageId = `kf-${rawConversationId}-${String(sendRes.message_id).trim()}`;
      }
    } else if (isRealKufarChat && !isDbMockMode()) {
      throw new Error('KUFAR_LOGIN и KUFAR_PASSWORD не заданы для отправки в Kufar API');
    }

    const saved = await replyToKufarChat(cleanChatId, KUFAR_FIRST_MESSAGE_AUTO_REPLY, {
      sender: 'system',
      isAutoReply: true,
      externalMessageId,
    });

    if (!saved) {
      throw new Error('Не удалось обновить auto_reply_sent в таблице kufar_chats');
    }

    if (saved.skipped) {
      return {
        sent: false,
        skipped: true,
        alreadySent: Boolean(saved.alreadySent),
        deliveredToKufar,
      };
    }

    console.log('[AutoReply] Sent successfully');

    return {
      sent: true,
      deliveredToKufar,
      externalMessageId: externalMessageId || saved.message?.id,
    };
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : String(err);
    const safeMessage = getAutoReplyKufarClient().sanitizeText(rawMessage);
    console.error('[AutoReply] Failed:', safeMessage);
    return {
      sent: false,
      error: safeMessage,
    };
  }
}

export async function sendKufarAutoReply(
  chatId: string,
  clientName: string
): Promise<SendKufarAutoReplyResult> {
  const cleanChatId = String(chatId || '').trim();
  const inFlight = getInFlightMap();
  const existing = inFlight.get(cleanChatId);
  if (existing) {
    return existing;
  }

  const promise = runSendKufarAutoReply(cleanChatId, clientName).finally(() => {
    inFlight.delete(cleanChatId);
  });

  inFlight.set(cleanChatId, promise);
  return promise;
}
