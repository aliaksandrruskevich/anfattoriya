import path from 'path';
import { mkdir, writeFile } from 'fs/promises';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export function detectImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return 'image/gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function saveAgentPhotoBuffer(
  rawAgentId: string,
  buffer: Buffer
): Promise<{ id: string; url: string; mime: string; size: number }> {
  if (buffer.length <= 0) {
    throw new Error('Пустой файл');
  }
  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error('Размер изображения не должен превышать 5 МБ');
  }

  const mime = detectImageMime(buffer);
  if (!mime) {
    throw new Error('Поддерживаются только изображения JPG, PNG, WebP или GIF');
  }

  const safeId =
    String(rawAgentId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 80) || `emp-${Date.now()}`;

  const agentsDir = path.join(process.cwd(), 'public', 'photo', 'agents');
  await mkdir(agentsDir, { recursive: true });

  const filename = `${safeId}.jpg`;
  await writeFile(path.join(agentsDir, filename), buffer);

  return {
    id: safeId,
    url: `/photo/agents/${filename}`,
    mime,
    size: buffer.length,
  };
}

/**
 * If an API payload sends a base64 data:image/... URI for an agent photo,
 * decodes and saves it to public/photo/agents/{id}.jpg and returns the file URL.
 */
export async function normalizeIncomingAgentPhoto(
  agentId: string,
  photo: unknown
): Promise<string | undefined> {
  if (typeof photo !== 'string') return undefined;
  const trimmed = photo.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  const commaIdx = trimmed.indexOf(',');
  if (commaIdx === -1) return '/photo/logo.png';
  const meta = trimmed.slice(0, commaIdx);
  const dataPart = trimmed.slice(commaIdx + 1);
  if (!/;base64/i.test(meta)) return '/photo/logo.png';

  const buffer = Buffer.from(dataPart, 'base64');
  const saved = await saveAgentPhotoBuffer(agentId, buffer);
  return saved.url;
}
