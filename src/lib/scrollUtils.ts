/**
 * Утилита снятия фокуса с кнопки отправки формы (предотвращает возврат скролла к футеру)
 * и плавной прокрутки страницы наверх после успешной отправки.
 */
export function blurActiveElement(target?: HTMLElement | null): void {
  if (typeof document !== 'undefined') {
    const active = document.activeElement as HTMLElement | null;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }
  if (target) {
    const submitBtn = target.querySelector?.('button[type="submit"], input[type="submit"]') as HTMLElement | null;
    if (submitBtn && typeof submitBtn.blur === 'function') {
      submitBtn.blur();
    }
    if (typeof target.blur === 'function') {
      target.blur();
    }
  }
}

export function scrollToTopAfterSubmit(target?: HTMLElement | null): void {
  blurActiveElement(target);
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}
