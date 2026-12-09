import { NextResponse } from 'next/server';
import { requireCrmSession } from '@/lib/auth';
import { getKufarConfigStatus, getKufarCredentials } from '@/lib/kufarAuthConfig';
import { syncKufarChatsViaHttpApi } from '@/lib/kufarHttpSync';
import { syncKufarChatsViaBrowser } from '@/lib/kufarLiveSync';

// POST /api/chats/fetch — загрузка переписок Kufar через HTTP API (Puppeteer только как fallback)
export async function POST() {
  const auth = await requireCrmSession();
  if (auth.errorResponse) return auth.errorResponse;

  const { login, password } = getKufarCredentials();
  if (!login || !password) {
    return NextResponse.json(
      {
        ok: false,
        ...getKufarConfigStatus(),
        error: 'В файле .env не заданы KUFAR_LOGIN и KUFAR_PASSWORD.',
      },
      { status: 400 }
    );
  }

  try {
    const summary = await syncKufarChatsViaHttpApi();
    return NextResponse.json({
      ...summary,
      ...getKufarConfigStatus(),
    });
  } catch (httpErr: any) {
    console.warn(
      '[POST /api/chats/fetch] HTTP API синхронизация не удалась, пробуем fallback на Puppeteer:',
      httpErr?.message || httpErr
    );

    try {
      const fallbackSummary = await syncKufarChatsViaBrowser();
      return NextResponse.json({
        ...fallbackSummary,
        mode: 'puppeteer_fallback',
        ...getKufarConfigStatus(),
      });
    } catch (browserErr: any) {
      return NextResponse.json(
        {
          ok: false,
          ...getKufarConfigStatus(),
          error:
            browserErr?.message ||
            httpErr?.message ||
            'Ошибка входа или синхронизации с Kufar',
        },
        { status: 502 }
      );
    }
  }
}
