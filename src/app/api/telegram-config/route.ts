import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { getTelegramSettings, saveTelegramSettings } from '@/lib/settingsStore';

function maskChatId(chatId: string | undefined): string {
  if (!chatId) return '';
  if (chatId.length <= 4) return '****';
  return `${chatId.slice(0, 2)}***${chatId.slice(-2)}`;
}

// GET /api/telegram-config — статус Telegram-интеграции (из БД settings с fallback на .env)
export async function GET() {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  const cfg = await getTelegramSettings(true);
  const hasToken = Boolean(cfg.botToken);

  return NextResponse.json({
    configured: hasToken && Boolean(cfg.chatId),
    tokenConfigured: hasToken,
    enabled: cfg.enabled,
    chatIdMasked: maskChatId(cfg.chatId),
    botUsername: cfg.botUsername,
  });
}

// POST /api/telegram-config — сохранение настроек Telegram в таблицу settings (MySQL)
export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const updated = await saveTelegramSettings({
      enabled: body?.enabled !== undefined ? Boolean(body.enabled) : undefined,
      chatId: body?.chatId !== undefined ? String(body.chatId).trim() : undefined,
      botUsername: body?.botUsername !== undefined ? String(body.botUsername).trim() : undefined,
      botToken: body?.botToken ? String(body.botToken).trim() : undefined,
    });

    return NextResponse.json({
      success: true,
      enabled: updated.enabled,
      botUsername: updated.botUsername,
      tokenConfigured: Boolean(updated.botToken),
      chatIdMasked: maskChatId(updated.chatId),
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
