import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const sportsRouter = Router();

function mapSession(s: { id: string; date: Date; title: string; durationHours: number; attended: boolean | null }) {
  return {
    id: s.id,
    date: s.date.toISOString(),
    title: s.title,
    durationHours: s.durationHours,
    attended: s.attended ?? null,
  };
}

function mapKBJU(k: { id: string; date: Date; calories: number; protein: number; fat: number; carbs: number }) {
  return {
    id: k.id,
    date: k.date.toISOString(),
    calories: k.calories,
    protein: k.protein,
    fat: k.fat,
    carbs: k.carbs,
  };
}

// Sport sessions
sportsRouter.get('/sessions', async (_req, res) => {
  try {
    const sessions = await prisma.sportSession.findMany({ orderBy: { date: 'desc' } });
    const mapped = sessions.map(mapSession);
    console.log(`[GET /sports/sessions] Returning ${mapped.length} sessions`);
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch sport sessions' });
  }
});

sportsRouter.post('/sessions', async (req, res) => {
  try {
    const body = req.body as { date: string; title: string; durationHours: number; attended?: boolean | null };
    const attended =
      body.attended === true || body.attended === false ? body.attended : null;
    const s = await prisma.sportSession.create({
      data: {
        date: new Date(body.date),
        title: body.title,
        durationHours: body.durationHours,
        attended,
      },
    });
    res.status(201).json(mapSession(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create sport session' });
  }
});

sportsRouter.patch('/sessions/:id', async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.date === 'string') data.date = new Date(body.date);
    if (typeof body.title === 'string') data.title = body.title;
    if (typeof body.durationHours === 'number') data.durationHours = body.durationHours;
    if (body.attended === null || typeof body.attended === 'boolean') data.attended = body.attended;
    const s = await prisma.sportSession.update({
      where: { id: req.params.id },
      data: data as any,
    });
    res.json(mapSession(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update sport session' });
  }
});

sportsRouter.delete('/sessions/:id', async (req, res) => {
  try {
    await prisma.sportSession.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete sport session' });
  }
});

// KBJU entries
sportsRouter.get('/kbju', async (_req, res) => {
  try {
    const entries = await prisma.kBJUEntry.findMany({ orderBy: { date: 'desc' } });
    res.json(entries.map(mapKBJU));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch KBJU entries' });
  }
});

sportsRouter.post('/kbju', async (req, res) => {
  try {
    const body = req.body as { date: string; calories: number; protein: number; fat: number; carbs: number };
    const k = await prisma.kBJUEntry.create({
      data: {
        date: new Date(body.date),
        calories: body.calories,
        protein: body.protein,
        fat: body.fat,
        carbs: body.carbs,
      },
    });
    res.status(201).json(mapKBJU(k));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create KBJU entry' });
  }
});

sportsRouter.delete('/kbju/:id', async (req, res) => {
  try {
    await prisma.kBJUEntry.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete KBJU entry' });
  }
});




