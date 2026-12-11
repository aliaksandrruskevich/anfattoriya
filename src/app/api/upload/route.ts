import { NextRequest, NextResponse } from 'next/server';
import { isAdminRole, requireCrmSession } from '@/lib/auth';
import { saveAgentPhotoBuffer } from '@/lib/agentPhotoUpload';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const auth = await requireCrmSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawAgentId = formData.get('agentId');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Файл изображения не передан' },
        { status: 400 }
      );
    }

    const sanitizedId = String(rawAgentId || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 80);

    const agentId = sanitizedId || `emp-${Date.now()}`;
    const isAdmin = isAdminRole(auth.agent);

    if (!isAdmin && agentId !== auth.agent.id) {
      return NextResponse.json(
        { error: 'Недостаточно прав для загрузки фото другого сотрудника' },
        { status: 403 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    try {
      const saved = await saveAgentPhotoBuffer(agentId, buffer);
      return NextResponse.json({
        ok: true,
        ...saved,
      });
    } catch (validationErr: any) {
      const msg = validationErr?.message || 'Ошибка при сохранении изображения';
      const status = msg.includes('5 МБ') ? 413 : 400;
      return NextResponse.json({ error: msg }, { status });
    }
  } catch (error: any) {
    console.error('[POST /api/upload]', error);
    return NextResponse.json(
      { error: error?.message || 'Ошибка при сохранении изображения' },
      { status: 500 }
    );
  }
}
