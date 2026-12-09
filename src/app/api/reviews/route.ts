import { NextResponse, NextRequest } from 'next/server';
import { execute, isDbMockMode, queryOne } from '@/lib/db';
import { ensureReviewsTableIfNeeded, getAllReviews, getReviews } from '@/lib/repository';
import { getSessionAgent, requireAdminSession } from '@/lib/auth';
import { getMockStore } from '@/lib/mockStore';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const all = searchParams.get('all') === 'true';

    if (all) {
      const auth = await requireAdminSession();
      if (auth.errorResponse) return auth.errorResponse;
      const reviews = await getAllReviews();
      return NextResponse.json(reviews, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const reviews = await getReviews();
    return NextResponse.json(reviews, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: any) {
    console.error('[GET /api/reviews]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionAgent();
    if (!session) {
      const ip = getClientIp(request);
      const rl = checkRateLimit(`reviews-post:${ip}`, 3, 60 * 60 * 1000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Слишком много отзывов. Повторите через ${rl.retryAfterSec} сек.` },
          { status: 429 }
        );
      }
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Некорректное тело запроса' }, { status: 400 });
    }

    // Honeypot-проверка против спам-ботов
    if (
      (typeof body.website === 'string' && body.website.trim() !== '') ||
      (typeof body.url === 'string' && body.url.trim() !== '')
    ) {
      return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 });
    }

    const author = String(body.author || '').trim();
    const text = String(body.text || '').trim();
    const role = String(body.role || '').trim() || 'Клиент';

    if (author.length < 2 || text.length < 3) {
      return NextResponse.json(
        { error: 'Укажите имя (от 2 символов) и текст отзыва (от 3 символов)' },
        { status: 400 }
      );
    }

    const id =
      session && body.id
        ? String(body.id).slice(0, 120)
        : `review-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // Публичные отзывы посетителей уходят на премодерацию (published: false)
    const published = session ? body.published !== false : false;
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating ?? 5) || 5)));

    const newReview = {
      id,
      author: author.slice(0, 120),
      role: role.slice(0, 160),
      rating,
      text: text.slice(0, 2000),
      date: String(body.date || new Date().toLocaleDateString('ru-RU')).slice(0, 64),
      avatar: body.avatar ? String(body.avatar).slice(0, 500) : undefined,
      published,
    };

    if (isDbMockMode()) {
      getMockStore().reviews.unshift(newReview);
      return NextResponse.json(newReview, { status: 201 });
    }

    await ensureReviewsTableIfNeeded();

    const insertRes = await execute(
      `INSERT INTO reviews (id, author, role, rating, text, date, avatar, published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newReview.id,
        newReview.author,
        newReview.role,
        newReview.rating,
        newReview.text,
        newReview.date,
        newReview.avatar ?? null,
        published ? 1 : 0,
      ]
    );

    const created = await queryOne<any>('SELECT * FROM reviews WHERE id = ? LIMIT 1', [id]);
    if (!created && insertRes.affectedRows === 0) {
      return NextResponse.json(
        { error: 'Не удалось сохранить отзыв в базу данных' },
        { status: 500 }
      );
    }

    const formatted = created
      ? {
          id: String(created.id),
          author: String(created.author),
          role: String(created.role || ''),
          rating: Number(created.rating) || 5,
          text: String(created.text),
          date: String(created.date || newReview.date),
          avatar: created.avatar ?? undefined,
          published: Boolean(created.published),
        }
      : newReview;

    return NextResponse.json(formatted, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/reviews]', error);
    return NextResponse.json({ error: error.message || 'Ошибка сохранения отзыва' }, { status: 500 });
  }
}

// PUT /api/reviews — синхронизация списка отзывов из CRM (только админ)
export async function PUT(request: NextRequest) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    if (!Array.isArray(body)) {
      return NextResponse.json({ error: 'Ожидается массив отзывов' }, { status: 400 });
    }

    if (isDbMockMode()) {
      getMockStore().reviews = body.map((r: any) => ({
        id: String(r.id || `rev-${Date.now()}`),
        author: String(r.author || '').trim(),
        role: String(r.role || '').trim(),
        rating: Math.min(5, Math.max(1, Math.round(Number(r.rating ?? 5) || 5))),
        text: String(r.text || '').trim(),
        date: String(r.date || new Date().toLocaleDateString('ru-RU')),
        avatar: r.avatar ?? undefined,
        published: r.published !== false,
      }));
      return NextResponse.json({ ok: true, count: getMockStore().reviews.length });
    }

    await ensureReviewsTableIfNeeded();

    const keptIds: string[] = [];
    for (const r of body) {
      const rid = String(r.id || `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      keptIds.push(rid);
      await execute(
        `INSERT INTO reviews (id, author, role, rating, text, date, avatar, published)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           author = VALUES(author),
           role = VALUES(role),
           rating = VALUES(rating),
           text = VALUES(text),
           date = VALUES(date),
           published = VALUES(published)`,
        [
          rid,
          String(r.author || '').trim().slice(0, 120),
          String(r.role || '').trim().slice(0, 160),
          Math.min(5, Math.max(1, Math.round(Number(r.rating ?? 5) || 5))),
          String(r.text || '').trim().slice(0, 2000),
          String(r.date || new Date().toLocaleDateString('ru-RU')).slice(0, 64),
          r.avatar ?? null,
          r.published !== false ? 1 : 0,
        ]
      );
    }

    if (keptIds.length === 0) {
      await execute('DELETE FROM reviews');
    } else {
      const placeholders = keptIds.map(() => '?').join(',');
      await execute(`DELETE FROM reviews WHERE id NOT IN (${placeholders})`, keptIds);
    }

    return NextResponse.json({ ok: true, count: keptIds.length });
  } catch (error: any) {
    console.error('[PUT /api/reviews]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}