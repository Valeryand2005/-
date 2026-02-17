import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const deadlinesRouter = Router();

function mapDeadline(d: {
  id: string;
  subject: string;
  title: string;
  dueAt: Date;
  priority: string;
  status: string;
  description: string | null;
  category: string | null;
  tasks: string | null;
}) {
  let tasks: unknown;
  try {
    tasks = d.tasks ? JSON.parse(d.tasks) : undefined;
  } catch {
    tasks = undefined;
  }
  return {
    id: d.id,
    subject: d.subject,
    title: d.title,
    dueAt: d.dueAt.toISOString(),
    priority: d.priority,
    status: d.status,
    description: d.description ?? undefined,
    category: d.category ?? undefined,
    tasks,
  };
}

deadlinesRouter.get('/', async (_req, res) => {
  try {
    const deadlines = await prisma.deadline.findMany({ orderBy: { dueAt: 'asc' } });
    res.json(deadlines.map(mapDeadline));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch deadlines' });
  }
});

deadlinesRouter.post('/', async (req, res) => {
  try {
    const body = req.body as {
      subject: string;
      title: string;
      dueAt: string;
      priority?: string;
      status?: string;
      description?: string;
      category?: string;
      tasks?: unknown;
    };
    const d = await prisma.deadline.create({
      data: {
        subject: body.subject,
        title: body.title,
        dueAt: new Date(body.dueAt),
        priority: (body.priority as any) ?? 'MEDIUM',
        status: (body.status as any) ?? 'TODO',
        description: body.description ?? null,
        category: body.category ? (body.category as any) : null,
        tasks: body.tasks ? JSON.stringify(body.tasks) : null,
      },
    });
    res.status(201).json(mapDeadline(d as any));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create deadline' });
  }
});

deadlinesRouter.patch('/:id', async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.subject === 'string') data.subject = body.subject;
    if (typeof body.title === 'string') data.title = body.title;
    if (typeof body.dueAt === 'string') data.dueAt = new Date(body.dueAt);
    if (typeof body.priority === 'string') data.priority = body.priority;
    if (typeof body.status === 'string') data.status = body.status;
    if (typeof body.description === 'string') data.description = body.description;
    if (typeof body.category === 'string') data.category = body.category;
    if (Array.isArray(body.tasks)) {
      data.tasks = JSON.stringify(body.tasks);
    }
    const d = await prisma.deadline.update({
      where: { id: req.params.id },
      data: data as any,
    });
    res.json(mapDeadline(d as any));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update deadline' });
  }
});

deadlinesRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.deadline.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete deadline' });
  }
});




