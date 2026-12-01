import { NextRequest, NextResponse } from 'next/server';
import { execute, isDbMockMode, queryOne } from '@/lib/db';
import { requireAdminSession } from '@/lib/auth';
import { getMockStore } from '@/lib/mockStore';

export const dynamic = 'force-dynamic';

interface StoredAgentReview {
  id: string;
  author: string;
  text: string;
  date: string;
  rating: number;
}

function parseAgentReviews(raw: unknown): StoredAgentReview[] {
  let list: any[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      return [];
    }
  }
  return list
    .filter((r) => r && r.author && r.text)
    .map((r, idx) => ({
      id: String(r.id || `rev-${idx}-${Date.now()}`),
      author: String(r.author),
      text: String(r.text),
      date: String(r.date || new Date().toLocaleDateString('ru-RU')),
      rating: Math.min(5, Math.max(1, Math.round(Number(r.rating ?? 5) || 5))),
    }));
}

// GET /api/agents/[id]/reviews — получить отзывы о риэлтере
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (isDbMockMode()) {
      const agent = getMockStore().agents.find((a) => a.id === id);
      if (!agent) {
        return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
      }
      return NextResponse.json(
        { reviews: parseAgentReviews(agent.reviews) },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const row = await queryOne<any>('SELECT id, reviews FROM agents WHERE id = ? LIMIT 1', [id]);
    if (!row) {
      return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
    }

    return NextResponse.json(
      { reviews: parseAgentReviews(row.reviews) },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: any) {
    console.error('[GET /api/agents/[id]/reviews]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST /api/agents/[id]/reviews — сохранить и опубликовать отзыв о риэлтере
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const author = String(body.author || '').trim();
    const text = String(body.text || '').trim();

    if (author.length < 2 || text.length < 3) {
      return NextResponse.json(
        { error: 'Укажите имя (от 2 символов) и текст отзыва (от 3 символов)' },
        { status: 400 }
      );
    }

    const newReview: StoredAgentReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author: author.slice(0, 140),
      text: text.slice(0, 2000),
      rating: Math.min(5, Math.max(1, Math.round(Number(body.rating ?? 5) || 5))),
      date: String(body.date || new Date().toLocaleDateString('ru-RU')).slice(0, 64),
    };

    if (isDbMockMode()) {
      const store = getMockStore();
      const idx = store.agents.findIndex((a) => a.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
      }
      const existing = parseAgentReviews(store.agents[idx].reviews);
      const updated = [newReview, ...existing];
      store.agents[idx] = { ...store.agents[idx], reviews: updated };
      return NextResponse.json({ review: newReview, reviews: updated }, { status: 201 });
    }

    const row = await queryOne<any>('SELECT id, reviews FROM agents WHERE id = ? LIMIT 1', [id]);
    if (!row) {
      return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
    }

    const existing = parseAgentReviews(row.reviews);
    const updated = [newReview, ...existing];

    const res = await execute('UPDATE agents SET reviews = ? WHERE id = ?', [
      JSON.stringify(updated),
      id,
    ]);
    if (res.affectedRows === 0) {
      return NextResponse.json(
        { error: 'Не удалось сохранить отзыв о риэлтере' },
        { status: 500 }
      );
    }

    return NextResponse.json({ review: newReview, reviews: updated }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/agents/[id]/reviews]', error);
    return NextResponse.json({ error: error.message || 'Ошибка сохранения отзыва' }, { status: 500 });
  }
}

// DELETE /api/agents/[id]/reviews?reviewId=... — удалить отзыв у риэлтера (только админ)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const reviewId = searchParams.get('reviewId') || '';

    if (!reviewId) {
      return NextResponse.json({ error: 'Укажите reviewId' }, { status: 400 });
    }

    if (isDbMockMode()) {
      const store = getMockStore();
      const idx = store.agents.findIndex((a) => a.id === id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
      }
      const existing = parseAgentReviews(store.agents[idx].reviews);
      const updated = existing.filter((r) => r.id !== reviewId);
      store.agents[idx] = { ...store.agents[idx], reviews: updated };
      return NextResponse.json({ ok: true, reviews: updated });
    }

    const row = await queryOne<any>('SELECT id, reviews FROM agents WHERE id = ? LIMIT 1', [id]);
    if (!row) {
      return NextResponse.json({ error: 'Агент не найден' }, { status: 404 });
    }

    const existing = parseAgentReviews(row.reviews);
    const updated = existing.filter((r) => r.id !== reviewId);

    await execute('UPDATE agents SET reviews = ? WHERE id = ?', [
      JSON.stringify(updated),
      id,
    ]);

    return NextResponse.json({ ok: true, reviews: updated });
  } catch (error: any) {
    console.error('[DELETE /api/agents/[id]/reviews]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
