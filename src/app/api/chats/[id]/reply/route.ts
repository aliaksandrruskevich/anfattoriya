import { NextRequest, NextResponse } from 'next/server';
import { getKufarChatWithMessages, replyToKufarChat } from '@/lib/kufarChatsStore';
import { upsertBuyerFromKufarChat } from '@/lib/kufarBuyerSync';
import { getSessionAgent } from '@/lib/auth';
import { getKufarCredentials, verifySyncSecretHeader } from '@/lib/kufarAuthConfig';
import { KufarApiClient } from '@/lib/kufarApiClient';

const globalForClient = globalThis as unknown as {
  __kufarReplyApiClient?: KufarApiClient;
};

function getReplyKufarClient(): KufarApiClient {
  if (!globalForClient.__kufarReplyApiClient) {
    const { login, password } = getKufarCredentials();
    globalForClient.__kufarReplyApiClient = new KufarApiClient({ login, password });
  }
  return globalForClient.__kufarReplyApiClient;
}

// POST /api/chats/[id]/reply — отправка ответа менеджера или автоответа CRM + доставка в Kufar через HTTP API
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionAgent();
  const hasSyncSecret = verifySyncSecretHeader(request);
  if (!session && !hasSyncSecret) {
    return NextResponse.json(
      { error: 'Необходима авторизация в CRM или секрет синхронизации' },
      { status: 401 }
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const text = String(body?.text || '').trim();
    const sender: 'agent' | 'system' = body?.sender === 'system' ? 'system' : 'agent';
    const isAutoReply = Boolean(body?.isAutoReply || sender === 'system');

    if (!text) {
      return NextResponse.json({ error: 'Текст сообщения не может быть пустым' }, { status: 400 });
    }

    const existing = await getKufarChatWithMessages(id);
    if (!existing) {
      return NextResponse.json({ error: 'Чат не найден' }, { status: 404 });
    }

    if (isAutoReply && existing.chat.auto_reply_sent) {
      return NextResponse.json(
        {
          ok: true,
          skipped: true,
          alreadySent: true,
          deliveredToKufar: false,
          chat: existing.chat,
          message: null,
        },
        { status: 200 }
      );
    }

    let deliveredToKufar = false;
    let externalMessageId: string | undefined;
    const { login, password } = getKufarCredentials();
    const isRealKufarChat = id.startsWith('kufar-') && !id.startsWith('kufar-chat-10');

    if (login && password && isRealKufarChat) {
      const rawConversationId = id.slice('kufar-'.length);
      try {
        const client = getReplyKufarClient();
        const sendRes = await client.sendMessage(rawConversationId, text);
        deliveredToKufar = true;
        if (sendRes?.message_id) {
          externalMessageId = `kf-${rawConversationId}-${String(sendRes.message_id).trim()}`;
        }
      } catch (kufarErr: any) {
        const safeErrMsg = getReplyKufarClient().sanitizeText(
          kufarErr?.message || 'Ошибка доставки сообщения в Kufar'
        );
        console.warn(`[POST /api/chats/[id]/reply] Kufar send failed for ${id}: ${safeErrMsg}`);

        if (isAutoReply) {
          return NextResponse.json(
            {
              error: safeErrMsg,
              deliveredToKufar: false,
            },
            { status: 502 }
          );
        }
      }
    }

    const result = await replyToKufarChat(id, text, {
      sender,
      isAutoReply,
      externalMessageId,
    });
    if (!result) {
      return NextResponse.json({ error: 'Чат не найден' }, { status: 404 });
    }

    if (!result.skipped) {
      await upsertBuyerFromKufarChat(id).catch(() => {});
    }

    return NextResponse.json(
      {
        ...result,
        deliveredToKufar,
        ...(externalMessageId ? { externalMessageId } : {}),
      },
      { status: result.skipped ? 200 : 201 }
    );
  } catch (error: any) {
    console.error('[POST /api/chats/[id]/reply]', error);
    return NextResponse.json({ error: error.message || 'Ошибка отправки ответа' }, { status: 500 });
  }
}
