import { NextResponse, NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { execute, isDbMockMode } from '@/lib/db';
import { ensureAgentsTelegramColumn, getAgentById } from '@/lib/repository';
import { getAgentSlug } from '@/lib/routes';
import {
  getSessionAgent,
  isAdminRole,
  requireAdminSession,
  requireCrmSession,
} from '@/lib/auth';
import { getMockStore } from '@/lib/mockStore';
import {
  normalizeTelegramUsername,
  sanitizeAgentForClient,
  sanitizeAgentForPublic,
} from '@/lib/sanitize';
import { normalizeIncomingAgentPhoto } from '@/lib/agentPhotoUpload';
import bcrypt from 'bcryptjs';

// GET /api/agents/[id] — один агент
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSessionAgent();
    const agent = await getAgentById(id);

    if (!agent || (!session && (agent.isDismissed || agent.status === 'dismissed'))) {
      return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
    }

    return NextResponse.json(
      session ? sanitizeAgentForClient(agent) : sanitizeAgentForPublic(agent)
    );
  } catch (error: any) {
    console.error('[GET /api/agents/[id]]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// PUT /api/agents/[id] — обновить агента
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireCrmSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await request.json();
    const isAdmin = isAdminRole(auth.agent);

    if (!isAdmin && auth.agent.id !== id) {
      return NextResponse.json(
        { error: 'Недостаточно прав для редактирования другого сотрудника' },
        { status: 403 }
      );
    }

    const adminAllowed = [
      'name', 'photo', 'role', 'experience', 'rating', 'phone', 'specialization',
      'dealsCount', 'isAdmin', 'isApproved', 'hasLeadsAccess', 'email', 'telegram_username',
      'achievements', 'agencyName', 'description', 'firstName', 'lastName',
      'patronymic', 'objectsCount', 'contact', 'certNo', 'certDate', 'cardNo',
      'status', 'isDismissed',
    ];
    const selfAllowed = [
      'name', 'photo', 'role', 'experience', 'phone', 'specialization', 'telegram_username',
      'achievements', 'description', 'firstName', 'lastName', 'patronymic', 'contact',
    ];
    const allowed = isAdmin ? adminAllowed : selfAllowed;

    const normalizedBody: Record<string, any> = { ...body };
    if (normalizedBody.telegram_username !== undefined) {
      normalizedBody.telegram_username = normalizeTelegramUsername(normalizedBody.telegram_username) ?? null;
    }
    if (normalizedBody.photo !== undefined) {
      try {
        const resolvedPhoto = await normalizeIncomingAgentPhoto(id, normalizedBody.photo);
        normalizedBody.photo = resolvedPhoto ? resolvedPhoto : null;
      } catch (photoErr: any) {
        return NextResponse.json(
          { error: photoErr?.message || 'Некорректное изображение' },
          { status: 400 }
        );
      }
    }
    if (body.name && typeof body.name === 'string') {
      const tokens = body.name.trim().split(/\s+/).filter(Boolean);
      if (tokens.length >= 2) {
        if (normalizedBody.lastName === undefined) normalizedBody.lastName = tokens[0];
        if (normalizedBody.firstName === undefined) normalizedBody.firstName = tokens[1];
        if (normalizedBody.patronymic === undefined && tokens.length >= 3) {
          normalizedBody.patronymic = tokens.slice(2).join(' ');
        }
      }
    }

    let hashedPassword: string | undefined = undefined;
    if (normalizedBody.password !== undefined && String(normalizedBody.password).trim() !== '') {
      hashedPassword = await bcrypt.hash(String(normalizedBody.password).trim(), 10);
    }

    if (isDbMockMode()) {
      const store = getMockStore();
      const idx = store.agents.findIndex((a) => a.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
      }
      const current = { ...store.agents[idx] };
      let changed = false;
      for (const key of allowed) {
        if (normalizedBody[key] !== undefined) {
          (current as any)[key] = ['isAdmin', 'isApproved', 'hasLeadsAccess', 'isDismissed'].includes(key)
            ? Boolean(normalizedBody[key])
            : normalizedBody[key] === null
              ? undefined
              : normalizedBody[key];
          changed = true;
        }
      }
      if (hashedPassword) {
        current.password = hashedPassword;
        changed = true;
      }
      if (!changed) {
        return NextResponse.json({ error: 'Нет полей для обновления' }, { status: 400 });
      }
      store.agents[idx] = current;
      try {
        revalidatePath('/');
        revalidatePath('/nasha-komanda');
        revalidatePath('/vybrat-agenta');
        revalidatePath(`/rieltor/${getAgentSlug(current)}`);
      } catch {}
      return NextResponse.json(sanitizeAgentForClient(current));
    }

    await ensureAgentsTelegramColumn();

    const fields: string[] = [];
    const values: any[] = [];

    for (const key of allowed) {
      if (normalizedBody[key] !== undefined) {
        fields.push(`${key} = ?`);
        if (['isAdmin', 'isApproved', 'hasLeadsAccess', 'isDismissed'].includes(key)) {
          values.push(normalizedBody[key] ? 1 : 0);
        } else {
          values.push(normalizedBody[key]);
        }
      }
    }

    if (hashedPassword) {
      fields.push('password = ?');
      values.push(hashedPassword);
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: 'Нет полей для обновления' }, { status: 400 });
    }

    values.push(id);
    await execute(`UPDATE agents SET ${fields.join(', ')} WHERE id = ?`, values);

    const updated = await getAgentById(id);
    if (!updated) {
      return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
    }

    try {
      revalidatePath('/');
      revalidatePath('/nasha-komanda');
      revalidatePath('/vybrat-agenta');
      revalidatePath(`/rieltor/${getAgentSlug(updated)}`);
    } catch {}

    return NextResponse.json(sanitizeAgentForClient(updated));
  } catch (error: any) {
    console.error('[PUT /api/agents/[id]]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/agents/[id] — soft delete (только админ)
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;

    if (isDbMockMode()) {
      const store = getMockStore();
      const idx = store.agents.findIndex((a) => a.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
      }
      store.agents[idx] = {
        ...store.agents[idx],
        status: 'dismissed',
        isDismissed: true,
      };
      return NextResponse.json({ ok: true });
    }

    await execute(
      `UPDATE agents SET status = 'dismissed', isDismissed = 1 WHERE id = ?`,
      [id]
    );

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[DELETE /api/agents/[id]]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}