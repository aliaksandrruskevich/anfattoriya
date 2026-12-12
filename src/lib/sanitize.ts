import type { Agent, Property } from '../types';

/**
 * Escapes HTML special characters for safe interpolation inside HTML / Telegram HTML templates.
 */
export function escapeHtml(input: unknown): string {
  const s = String(input ?? '');
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeUriForCheck(uri: string): string {
  return uri
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/[\u0000-\u0020\u00A0]+/g, '')
    .toLowerCase();
}

export function isSafeHref(href: string | undefined | null): boolean {
  if (!href) return false;
  const trimmed = String(href).trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return true;
  }
  const normalized = normalizeUriForCheck(trimmed);
  if (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:')
  ) {
    return false;
  }
  return (
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('mailto:') ||
    normalized.startsWith('tel:') ||
    normalized.startsWith('viber:')
  );
}

/**
 * Sanitizes rich HTML/Markdown-embedded HTML before passing into rehypeRaw / HTML renderers.
 * Strips dangerous tags (<script>, <iframe>, <object>, <embed>, <svg>, <math>, <style>, etc.),
 * inline event handlers (on*=), dangerous style directives, and javascript:/vbscript:/data: URIs.
 */
export function sanitizeRichHtml(raw: string | null | undefined): string {
  if (!raw) return '';
  let out = String(raw);

  // Strip HTML comments (can hide payloads or break parsers)
  out = out.replace(/<!--[\s\S]*?-->/g, '');

  // Remove dangerous paired tags and their content (repeat pass for nested payloads)
  for (let i = 0; i < 2; i++) {
    out = out.replace(
      /<\s*(script|style|iframe|object|embed|applet|svg|math|template|noscript|form|input|button|textarea|select|link|meta|base)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      ''
    );
  }
  // Remove self-closing / unclosed dangerous tags
  out = out.replace(
    /<\s*\/?\s*(script|style|iframe|object|embed|applet|svg|math|template|noscript|link|meta|base|form|input|button|textarea|select)\b[^>]*>/gi,
    ''
  );
  // Remove inline event handlers (onclick=, onerror=, onload=, etc.) and srcdoc / formaction
  out = out.replace(/\s+(?:on[a-z0-9_-]+|srcdoc|formaction)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip dangerous CSS style attributes (expression(), url(), javascript:, -moz-binding, @import)
  out = out.replace(
    /\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (full, dVal, sVal) => {
      const val = String(dVal ?? sVal ?? '').toLowerCase();
      if (/(expression|javascript:|vbscript:|url\s*\(|-moz-binding|@import)/i.test(val)) {
        return '';
      }
      return full;
    }
  );

  // Neutralize dangerous URIs (including whitespace/entity obfuscated javascript:/vbscript:/data:)
  out = out.replace(
    /\b(href|src|action|xlink:href|poster|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (full, attr, dVal, sVal, uVal) => {
      const val = String(dVal ?? sVal ?? uVal ?? '');
      const norm = normalizeUriForCheck(val);
      if (
        norm.startsWith('javascript:') ||
        norm.startsWith('vbscript:') ||
        norm.startsWith('data:text/html') ||
        norm.startsWith('data:image/svg') ||
        norm.startsWith('data:application/')
      ) {
        return `${attr}="#"`;
      }
      return full;
    }
  );

  return out;
}

/**
 * Validates and normalizes a contact phone number (at least 7 digits).
 */
export function isValidPhone(phone: unknown): boolean {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 16;
}

/**
 * Normalizes a Telegram username (strips leading @ or t.me/ URL prefixes) and validates it.
 * Returns clean username (letters, digits, underscores, 3..64 chars) or undefined if empty/invalid.
 */
export function normalizeTelegramUsername(raw: unknown): string | undefined {
  if (!raw) return undefined;
  let val = String(raw).trim();
  if (!val) return undefined;
  val = val
    .replace(/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();
  if (!/^[a-zA-Z0-9_]{3,64}$/.test(val)) {
    return undefined;
  }
  return val;
}

/**
 * Validates an external URL against allowed hosts and blocks SSRF targets
 * (localhost, loopback, link-local 169.254.0.0/16, private IPv4/IPv6 ranges).
 */
export function validateExternalUrl(rawUrl: string, allowedDomains: string[]): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Некорректный формат ссылки');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Разрешены только HTTP/HTTPS ссылки');
  }

  const host = parsed.hostname.toLowerCase();

  // Block raw IP addresses and localhost
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^[\d.]+$/.test(host) ||
    host.includes(':')
  ) {
    throw new Error('Запрещённый адрес хоста');
  }

  const isAllowed = allowedDomains.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
  if (!isAllowed) {
    throw new Error(`Поддерживаются только ссылки с доменов: ${allowedDomains.join(', ')}`);
  }

  return parsed;
}

/**
 * Strips private CRM fields from a Property before exposing to unauthenticated public endpoints / SSR pages.
 */
export function sanitizePropertyForPublic(prop: Property): Property {
  const {
    sellerPhone: _sellerPhone,
    contractNumber: _contractNumber,
    contractDate: _contractDate,
    contractStatus: _contractStatus,
    inventoryNo: _inventoryNo,
    sourceUrl: _sourceUrl,
    internalOnly: _internalOnly,
    crmOnly: _crmOnly,
    isClosedBase: _isClosedBase,
    ...publicFields
  } = prop;

  return {
    ...publicFields,
    isPublished: prop.isPublished ?? true,
  };
}

/**
 * Returns true if a property may be displayed publicly (active, published, not CRM-only/internal/closed-base).
 */
export function isPublicProperty(prop: Property): boolean {
  if (prop.status && prop.status !== 'active') return false;
  if (prop.isPublished === false || Number(prop.isPublished) === 0) return false;
  if (prop.isClosedBase || prop.internalOnly || prop.crmOnly) return false;
  return true;
}

function safeAgentPhoto(photo: string | undefined): string | undefined {
  if (!photo) return photo;
  const trimmed = photo.trim();
  if (trimmed.startsWith('data:')) {
    return '/photo/logo.png';
  }
  return trimmed;
}

/**
 * Strips authentication/private fields from Agent for authenticated CRM client use.
 */
export function sanitizeAgentForClient(agent: Agent): Agent {
  const { password: _password, ...rest } = agent as Agent & { password?: string };
  return {
    ...rest,
    photo: safeAgentPhoto(agent.photo) || '/photo/logo.png',
    isAdmin: Boolean(agent.isAdmin),
    isApproved: Boolean(agent.isApproved),
    hasLeadsAccess: Boolean(agent.hasLeadsAccess),
    isDismissed: Boolean(agent.isDismissed),
  };
}

/**
 * Strips email, UUIDs, manager links, certs, and password from Agent for unauthenticated public endpoints / SSR pages.
 */
export function sanitizeAgentForPublic(agent: Agent): Agent {
  const {
    password: _password,
    email: _email,
    userUuid: _userUuid,
    userId: _userId,
    assignedManagerId: _assignedManagerId,
    assignedManagerName: _assignedManagerName,
    certNo: _certNo,
    certDate: _certDate,
    cardNo: _cardNo,
    isAdmin: _isAdmin,
    hasLeadsAccess: _hasLeadsAccess,
    ...publicAgent
  } = agent as Agent & { password?: string };

  return {
    ...publicAgent,
    photo: safeAgentPhoto(agent.photo) || '/photo/logo.png',
    isApproved: Boolean(agent.isApproved),
    isDismissed: Boolean(agent.isDismissed),
  };
}
