interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  __fattoriaRateLimits?: Map<string, RateLimitEntry>;
};

function getBucketMap(): Map<string, RateLimitEntry> {
  if (!globalForRateLimit.__fattoriaRateLimits) {
    globalForRateLimit.__fattoriaRateLimits = new Map();
  }
  return globalForRateLimit.__fattoriaRateLimits;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const first = fwd.split(',')[0]?.trim();
  return first || req.headers.get('x-real-ip') || 'unknown';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const map = getBucketMap();
  const now = Date.now();
  const existing = map.get(key);

  if (!existing || existing.resetAt <= now) {
    map.set(key, { count: 1, resetAt: now + windowMs });
    if (map.size > 5000) {
      for (const [k, v] of map.entries()) {
        if (v.resetAt <= now) map.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
