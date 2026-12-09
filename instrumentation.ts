export async function register() {
  console.log('[Instrumentation] NEXT_RUNTIME =', process.env.NEXT_RUNTIME);
  console.log('[Instrumentation] register() вызван');

  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    console.log('[Instrumentation] Пропускаю — не nodejs runtime');
    return;
  }

  if (process.env.NODE_ENV === 'production' && !(process.env.SESSION_SECRET || process.env.AUTH_SECRET || '').trim()) {
    console.error('[CRITICAL] SESSION_SECRET is not set! Sessions will be invalid after restart.');
  }

  try {
    console.log('[Instrumentation] Загружаю instrumentation-node...');
    const mod = await import('./instrumentation-node');
    console.log('[Instrumentation] ✅ Модуль загружен, вызываю register()...');
    await mod.register();
    console.log('[Instrumentation] ✅ register() из instrumentation-node завершён');
  } catch (err: any) {
    console.error('[Instrumentation] ❌ Ошибка:', err?.message || err);
    console.error('[Instrumentation] Stack:', err?.stack);
  }
}