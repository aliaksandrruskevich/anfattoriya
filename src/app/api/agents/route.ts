import { NextResponse, NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { execute, isDbMockMode } from '@/lib/db';
import { ensureAgentsTelegramColumn, getAgentById, getAgents, getAllAgents } from '@/lib/repository';
import { getAgentSlug } from '@/lib/routes';
import { getSessionAgent, requireAdminSession, requireCrmSession } from '@/lib/auth';
import { getMockStore } from '@/lib/mockStore';
import {
  normalizeTelegramUsername,
  sanitizeAgentForClient,
  sanitizeAgentForPublic,
} from '@/lib/sanitize';
import { normalizeIncomingAgentPhoto } from '@/lib/agentPhotoUpload';
import bcrypt from 'bcryptjs';

// GET /api/agents?all=true — список агентов
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all') === 'true';

    if (all) {
      const auth = await requireCrmSession();
      if (auth.errorResponse) return auth.errorResponse;
      const agents = await getAllAgents();
      return NextResponse.json(agents.map(sanitizeAgentForClient));
    }

    const session = await getSessionAgent();
    const agents = await getAgents();
    return NextResponse.json(
      session ? agents.map(sanitizeAgentForClient) : agents.map(sanitizeAgentForPublic)
    );
  } catch (error: any) {
    console.error('[GET /api/agents]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/agents — создать агента (только админ)
export async function POST(request: NextRequest) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();

    if (!body.name || !body.phone) {
      return NextResponse.json(
        { error: 'Поля name и phone обязательны' },
        { status: 400 }
      );
    }

    const id = body.id || `agent-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nameTokens = String(body.name).trim().split(/\s+/).filter(Boolean);
    const derivedLastName = body.lastName ?? (nameTokens.length >= 2 ? nameTokens[0] : undefined);
    const derivedFirstName = body.firstName ?? (nameTokens.length >= 2 ? nameTokens[1] : undefined);
    const derivedPatronymic = body.patronymic ?? (nameTokens.length >= 3 ? nameTokens.slice(2).join(' ') : undefined);
    const telegramUsername = normalizeTelegramUsername(body.telegram_username);

    let normalizedPhoto: string | undefined;
    try {
      normalizedPhoto = await normalizeIncomingAgentPhoto(id, body.photo);
    } catch (photoErr: any) {
      return NextResponse.json(
        { error: photoErr?.message || 'Некорректное изображение' },
        { status: 400 }
      );
    }
    const finalPhoto = normalizedPhoto || '/photo/logo.png';

    const hashedPassword =
      body.password && String(body.password).trim()
        ? await bcrypt.hash(String(body.password).trim(), 10)
        : undefined;

    if (isDbMockMode()) {
      const store = getMockStore();
      if (
        store.agents.some(
          (a) =>
            a.id === id ||
            (body.email && a.email && a.email.toLowerCase() === String(body.email).toLowerCase())
        )
      ) {
        return NextResponse.json({ error: 'Агент с таким ID или email уже существует' }, { status: 409 });
      }
      const newRecord = {
        id,
        name: String(body.name),
        photo: finalPhoto,
        role: body.role || 'Аттестованный риэлтер',
        experience: body.experience ?? undefined,
        rating: Number(body.rating ?? 5),
        phone: String(body.phone),
        specialization: body.specialization || 'all',
        dealsCount: Number(body.dealsCount ?? 0),
        isAdmin: Boolean(body.isAdmin),
        isApproved: body.isApproved !== false,
        hasLeadsAccess: Boolean(body.hasLeadsAccess),
        password: hashedPassword,
        email: body.email ?? undefined,
        telegram_username: telegramUsername,
        achievements: body.achievements ?? undefined,
        assignedManagerId: body.assignedManagerId ?? undefined,
        assignedManagerName: body.assignedManagerName ?? undefined,
        agencyName: body.agencyName ?? 'ООО «АН Фаттория»',
        description: body.description ?? undefined,
        firstName: derivedFirstName,
        lastName: derivedLastName,
        patronymic: derivedPatronymic,
        objectsCount: Number(body.objectsCount ?? 0),
        userUuid: body.userUuid ?? undefined,
        userId: body.userId ?? undefined,
        contact: body.contact ?? undefined,
        certNo: body.certNo ?? undefined,
        certDate: body.certDate ?? undefined,
        cardNo: body.cardNo ?? undefined,
        status: (body.status ?? 'active') as 'active' | 'dismissed',
        isDismissed: Boolean(body.isDismissed),
      };
      store.agents.push(newRecord);
      return NextResponse.json(sanitizeAgentForClient(newRecord), { status: 201 });
    }

    await ensureAgentsTelegramColumn();

    await execute(
      `INSERT INTO agents (
        id, name, photo, role, experience, rating, phone, specialization,
        dealsCount, isAdmin, isApproved, hasLeadsAccess, password, email, telegram_username,
        achievements, assignedManagerId, assignedManagerName, agencyName,
        description, firstName, lastName, patronymic, objectsCount,
        userUuid, userId, contact, certNo, certDate, cardNo, status, isDismissed, reviews
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.name,
        finalPhoto,
        body.role || 'Аттестованный риэлтер',
        body.experience ?? null,
        body.rating ?? 5,
        body.phone,
        body.specialization || 'all',
        body.dealsCount ?? 0,
        body.isAdmin ? 1 : 0,
        body.isApproved !== false ? 1 : 0,
        body.hasLeadsAccess ? 1 : 0,
        hashedPassword ?? null,
        body.email ?? null,
        telegramUsername ?? null,
        body.achievements ?? null,
        body.assignedManagerId ?? null,
        body.assignedManagerName ?? null,
        body.agencyName ?? 'ООО «АН Фаттория»',
        body.description ?? null,
        derivedFirstName ?? null,
        derivedLastName ?? null,
        derivedPatronymic ?? null,
        body.objectsCount ?? 0,
        body.userUuid ?? null,
        body.userId ?? null,
        body.contact ?? null,
        body.certNo ?? null,
        body.certDate ?? null,
        body.cardNo ?? null,
        body.status ?? 'active',
        body.isDismissed ? 1 : 0,
        null,
      ]
    );

    const created = await getAgentById(id);

    try {
      revalidatePath('/');
      revalidatePath('/nasha-komanda');
      revalidatePath('/vybrat-agenta');
      if (created) revalidatePath(`/rieltor/${getAgentSlug(created)}`);
    } catch {}

    return NextResponse.json(created ? sanitizeAgentForClient(created) : { id }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/agents]', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return NextResponse.json({ error: 'Агент с таким ID или email уже существует' }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}