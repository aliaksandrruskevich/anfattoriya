import { NextRequest, NextResponse } from 'next/server';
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

    const results = [];
    for (const item of items) {
      if (!item?.text || !String(item.text).trim()) continue;
      const res = await syncKufarIncomingMessage(item);
      results.push(res);
    }

    return NextResponse.json({
      ok: true,
      processed: results.length,
      createdChats: results.filter((r) => r.createdChat).length,
      results,
    }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/chats/sync]', error);
    return NextResponse.json({ error: error.message || 'Ошибка синхронизации' }, { status: 500 });
  }
}
