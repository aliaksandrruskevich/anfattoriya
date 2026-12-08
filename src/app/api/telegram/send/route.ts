import { NextResponse } from 'next/server';
import { escapeHtml, isValidPhone } from '@/lib/sanitize';
import { getSessionAgent } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

const globalForTg = globalThis as unknown as {
  __fattoriaTgConfig?: { enabled: boolean; chatId?: string };
};

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`tg-send:${ip}`, 15, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: `Превышен лимит запросов. Повторите через ${rl.retryAfterSec} сек.` },
        { status: 429 }
      );
    }

    const session = await getSessionAgent();
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Некорректное тело запроса' }, { status: 400 });
    }

    const { name, phone, typeOrPrice, formName, date, message, extra } = body;

    if (!session) {
      if (!phone || !isValidPhone(phone)) {
        return NextResponse.json({ success: false, error: 'Укажите корректный номер телефона' }, { status: 400 });
      }
    } else if (phone && !isValidPhone(phone) && !message) {
      return NextResponse.json({ success: false, error: 'Некорректный номер телефона' }, { status: 400 });
    }

    const runtimeCfg = globalForTg.__fattoriaTgConfig;
    if (runtimeCfg && runtimeCfg.enabled === false) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = runtimeCfg?.chatId || process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: 'Telegram credentials not configured on server',
      });
    }

    const timeStr = escapeHtml(
      String(date || new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Minsk' })).slice(0, 64)
    );

    const text = [
      `🔔 <b>Новая заявка с сайта | ООО «АН Фаттория»</b>`,
      ``,
      `👤 <b>Имя:</b> ${escapeHtml(String(name || 'Не указано').slice(0, 120))}`,
      `📞 <b>Телефон:</b> <code>${escapeHtml(String(phone || 'Не указан').slice(0, 40))}</code>`,
      `🏷️ <b>Услуга:</b> ${escapeHtml(String(typeOrPrice || 'Консультация').slice(0, 300))}`,
      `📍 <b>Источник:</b> ${escapeHtml(String(formName || 'Сайт').slice(0, 120))}`,
      extra ? `📋 <b>Детали:</b> ${escapeHtml(String(extra).slice(0, 500))}` : '',
      message ? `💬 <b>Сообщение:</b> ${escapeHtml(String(message).slice(0, 1500))}` : '',
      `⏱️ <b>Время:</b> ${timeStr}`,
    ]
      .filter(Boolean)
      .join('\n');

    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });

    const data = await tgRes.json();
    return NextResponse.json({ success: Boolean(data.ok), result: data.ok ? { messageId: data.result?.message_id } : undefined });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
