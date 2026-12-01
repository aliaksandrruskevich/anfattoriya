import { NextRequest, NextResponse } from 'next/server';
import { execute, isDbMockMode, queryOne } from '@/lib/db';
import { ensureReviewsTableIfNeeded } from '@/lib/repository';
import { requireAdminSession } from '@/lib/auth';
import { getMockStore } from '@/lib/mockStore';

// PATCH /api/reviews/[id] — обновить отзыв или статус публикации (только админ)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const body = await request.json();

    if (isDbMockMode()) {
      const store = getMockStore();
      const idx = store.reviews.findIndex((r) => r.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Отзыв не найден' }, { status: 404 });
      }
      const current = store.reviews[idx];
      const updated = {
        ...current,
        ...(body.author !== undefined ? { author: String(body.author).trim().slice(0, 120) } : {}),
        ...(body.role !== undefined ? { role: String(body.role).trim().slice(0, 160) } : {}),
        ...(body.rating !== undefined
          ? { rating: Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))) }
          : {}),
        ...(body.text !== undefined ? { text: String(body.text).trim().slice(0, 2000) } : {}),
        ...(body.date !== undefined ? { date: String(body.date).slice(0, 64) } : {}),
        ...(body.published !== undefined ? { published: Boolean(body.published) } : {}),
      };
      store.reviews[idx] = updated;
      return NextResponse.json(updated);
    }

    await ensureReviewsTableIfNeeded();

    const fields: string[] = [];
    const values: any[] = [];

    if (body.author !== undefined) {
      fields.push('author = ?');
      values.push(String(body.author).trim().slice(0, 120));
    }
    if (body.role !== undefined) {
      fields.push('role = ?');
      values.push(String(body.role).trim().slice(0, 160));
    }
    if (body.rating !== undefined) {
      fields.push('rating = ?');
      values.push(Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5))));
    }
    if (body.text !== undefined) {
      fields.push('text = ?');
      values.push(String(body.text).trim().slice(0, 2000));
    }
    if (body.date !== undefined) {
      fields.push('date = ?');
      values.push(String(body.date).slice(0, 64));
    }
    if (body.published !== undefined) {
      fields.push('published = ?');
      values.push(body.published ? 1 : 0);
    }

    if (fields.length === 0) {
      return NextResponse.json({ error: 'Нет полей для обновления' }, { status: 400 });
    }

    values.push(id);
    await execute(`UPDATE reviews SET ${fields.join(', ')} WHERE id = ?`, values);

    const updated = await queryOne<any>('SELECT * FROM reviews WHERE id = ? LIMIT 1', [id]);
    if (!updated) {
      return NextResponse.json({ error: 'Отзыв не найден' }, { status: 404 });
    }

    return NextResponse.json({
      id: String(updated.id),
      author: String(updated.author),
      role: String(updated.role || ''),
      rating: Number(updated.rating) || 5,
      text: String(updated.text),
      date: String(updated.date || ''),
      avatar: updated.avatar ?? undefined,
      published: Boolean(updated.published),
    });
  } catch (error: any) {
    console.error('[PATCH /api/reviews/[id]]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// DELETE /api/reviews/[id] — удалить отзыв (только админ)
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
      const before = store.reviews.length;
      store.reviews = store.reviews.filter((r) => r.id !== id);
      if (store.reviews.length === before) {
        return NextResponse.json({ error: 'Отзыв не найден' }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    await ensureReviewsTableIfNeeded();
    await execute('DELETE FROM reviews WHERE id = ?', [id]);
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error('[DELETE /api/reviews/[id]]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
