import { execute, isDbMockMode, query } from './db';

export interface TelegramSettings {
  botToken: string;
  chatId: string;
  enabled: boolean;
  botUsername: string;
}

const SETTING_KEYS = {
  botToken: 'telegram_bot_token',
  chatId: 'telegram_chat_id',
  enabled: 'telegram_enabled',
  botUsername: 'telegram_bot_username',
} as const;

const globalForSettings = globalThis as unknown as {
  __fattoriaSettingsTablePromise?: Promise<void>;
  __fattoriaTelegramSettingsCache?: TelegramSettings;
  __fattoriaMockSettings?: Record<string, string>;
};

function getMockSettingsMap(): Record<string, string> {
  if (!globalForSettings.__fattoriaMockSettings) {
    globalForSettings.__fattoriaMockSettings = {};
  }
  return globalForSettings.__fattoriaMockSettings;
}

export async function ensureSettingsTable(): Promise<void> {
  if (isDbMockMode()) return;

  if (!globalForSettings.__fattoriaSettingsTablePromise) {
    globalForSettings.__fattoriaSettingsTablePromise = (async () => {
      await execute(`
        CREATE TABLE IF NOT EXISTS settings (
          id VARCHAR(128) PRIMARY KEY,
          value TEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
    })();
  }

  await globalForSettings.__fattoriaSettingsTablePromise;
}

async function readSettingsMapFromDb(): Promise<Record<string, string>> {
  if (isDbMockMode()) {
    return { ...getMockSettingsMap() };
  }

  await ensureSettingsTable();

  const keys = Object.values(SETTING_KEYS);
  const placeholders = keys.map(() => '?').join(',');
  const rows = await query<{ id: string; value: string | null }>(
    `SELECT id, value FROM settings WHERE id IN (${placeholders})`,
    keys
  );

  const map: Record<string, string> = {};
  for (const row of rows) {
    if (row.id && row.value !== null && row.value !== undefined) {
      map[row.id] = String(row.value);
    }
  }
  return map;
}

async function upsertSetting(id: string, value: string): Promise<void> {
  if (isDbMockMode()) {
    getMockSettingsMap()[id] = value;
    return;
  }

  await ensureSettingsTable();
  await execute(
    `INSERT INTO settings (id, value)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE value = VALUES(value)`,
    [id, value]
  );
}

/**
 * Читает настройки Telegram: приоритет у таблицы settings в БД, fallback на .env.
 */
export async function getTelegramSettings(forceRefresh = false): Promise<TelegramSettings> {
  if (!forceRefresh && globalForSettings.__fattoriaTelegramSettingsCache) {
    return globalForSettings.__fattoriaTelegramSettingsCache;
  }

  const dbMap = await readSettingsMapFromDb();

  const dbToken = (dbMap[SETTING_KEYS.botToken] || '').trim();
  const dbChatId = (dbMap[SETTING_KEYS.chatId] || '').trim();
  const dbEnabledRaw = dbMap[SETTING_KEYS.enabled];
  const dbBotUsername = (dbMap[SETTING_KEYS.botUsername] || '').trim();

  const resolved: TelegramSettings = {
    botToken: dbToken || (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    chatId: dbChatId || (process.env.TELEGRAM_CHAT_ID || '').trim(),
    enabled:
      dbEnabledRaw !== undefined
        ? dbEnabledRaw !== 'false' && dbEnabledRaw !== '0'
        : true,
    botUsername:
      dbBotUsername || (process.env.TELEGRAM_BOT_USERNAME || '').trim() || '@anfattoria_bot',
  };

  globalForSettings.__fattoriaTelegramSettingsCache = resolved;
  return resolved;
}

/**
 * Сохраняет настройки Telegram в таблицу settings (MySQL) и обновляет кэш в памяти.
 */
export async function saveTelegramSettings(partial: {
  botToken?: string;
  chatId?: string;
  enabled?: boolean;
  botUsername?: string;
}): Promise<TelegramSettings> {
  if (partial.botToken !== undefined) {
    const cleanToken = String(partial.botToken).trim();
    if (cleanToken) {
      await upsertSetting(SETTING_KEYS.botToken, cleanToken);
    }
  }

  if (partial.chatId !== undefined) {
    await upsertSetting(SETTING_KEYS.chatId, String(partial.chatId).trim());
  }

  if (partial.enabled !== undefined) {
    await upsertSetting(SETTING_KEYS.enabled, partial.enabled ? 'true' : 'false');
  }

  if (partial.botUsername !== undefined) {
    const cleanUser = String(partial.botUsername).trim();
    if (cleanUser) {
      await upsertSetting(SETTING_KEYS.botUsername, cleanUser);
    }
  }

  return await getTelegramSettings(true);
}

/**
 * Предзагружает настройки из БД в память сервера при старте.
 */
export async function preloadServerSettings(): Promise<void> {
  try {
    await ensureSettingsTable();
    await getTelegramSettings(true);
  } catch (err: any) {
    console.warn('[SettingsStore] Не удалось предзагрузить настройки из БД:', err?.message || err);
  }
}
