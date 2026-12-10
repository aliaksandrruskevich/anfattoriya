import { NextRequest, NextResponse } from 'next/server';
import { sendKufarAutoReply } from '@/lib/kufarAutoReply';
import { upsertBuyerFromKufarChat } from '@/lib/kufarBuyerSync';
import { syncKufarIncomingMessage, type SyncKufarPayload } from '@/lib/kufarChatsStore';
import { getSessionAgent } from '@/lib/auth';
import { verifySyncSecretHeader } from '@/lib/kufarAuthConfig';

// POST /api/chats/sync — приём новых сообщений из парсера Kufar (HTTP API eapi.kufar.by)
export async function POST(request: NextRequest) {
  const session = await getSessionAgent();
  if (!session && !verifySyncSecretHeader(request)) {
    return NextResponse.json({ error: 'Недействительный секрет синхронизации' }, { status: 401 });
  }

  try {
    const body = await request.json();

    const items: SyncKufarPayload[] = Array.isArray(body?.messages)
      ? body.messages
      : [body];

    if (!items.length || !items[0]?.text) {
      return NextResponse.json(
        { error: 'Ожидается text или массив messages с новыми сообщениями' },
        { status: 400 }
      );
    }

    const chatsWithAgentInBatch = new Set<string>();
    for (const item of items) {
      if ((item?.sender === 'agent' || item?.sender === 'system') && item.chatId) {
        chatsWithAgentInBatch.add(String(item.chatId).trim());
      }
    }

    const touchedChatIds = new Set<string>();
    const results = [];
    for (const item of items) {
      if (!item?.text || !String(item.text).trim()) continue;
      const res = await syncKufarIncomingMessage(item);

      let autoReplyAttempted = false;
      let autoReplySent = false;

      if (
        !res.duplicated &&
        res.message.sender === 'client' &&
        (res.createdChat || !res.chat.auto_reply_sent) &&
        !chatsWithAgentInBatch.has(res.chat.id)
      ) {
        autoReplyAttempted = true;
        const autoReplyRes = await sendKufarAutoReply(
          res.chat.id,
          res.chat.client_name || item.clientName || 'Клиент Kufar'
        );
        if (autoReplyRes.sent || autoReplyRes.alreadySent) {
          autoReplySent = true;
          res.chat.auto_reply_sent = true;
          res.shouldAutoReply = false;
        }
      }

      if (!res.duplicated || res.chat.client_phone) {
        touchedChatIds.add(res.chat.id);
      }

      results.push({
        ...res,
        autoReplyAttempted,
        autoReplySent,
      });
    }

    let buyersCreated = 0;
    let buyersUpdated = 0;
    for (const chatId of touchedChatIds) {
      const buyerRes = await upsertBuyerFromKufarChat(chatId);
      if (buyerRes.created) buyersCreated++;
      if (buyerRes.updated) buyersUpdated++;
    }

    return NextResponse.json({
      ok: true,
      processed: results.length,
      createdChats: results.filter((r) => r.createdChat).length,
      autoRepliesSent: results.filter((r) => r.autoReplySent).length,
      buyersCreated,
      buyersUpdated,
      results,
    }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/chats/sync]', error);
    return NextResponse.json({ error: error.message || 'Ошибка синхронизации' }, { status: 500 });
  }
}
