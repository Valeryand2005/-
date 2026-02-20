import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const studentsRouter = Router();

function mapLesson(l: { id: string; date: Date; topic: string; homework: string | null; controlWork: string | null; testScore: number | null; solvedTasks: string | null; topicComment: string | null; studentComment: string | null; status: string }) {
  let solvedTasksArray: number[] | undefined;
  if (l.solvedTasks) {
    try {
      solvedTasksArray = JSON.parse(l.solvedTasks);
    } catch {
      solvedTasksArray = undefined;
    }
  }
  
  return {
    id: l.id,
    date: l.date.toISOString(),
    topic: l.topic,
    homework: l.homework ?? undefined,
    controlWork: l.controlWork ?? undefined,
    testScore: l.testScore ?? undefined,
    solvedTasks: solvedTasksArray,
    topicComment: l.topicComment ?? undefined,
    studentComment: l.studentComment ?? undefined,
    status: l.status,
  };
}

function mapPayment(p: { id: string; date: Date; amount: number; status: string }) {
  return {
    id: p.id,
    date: p.date.toISOString(),
    amount: p.amount,
    status: p.status,
  };
}

function mapStudent(s: { id: string; name: string; avatarColor: string; contacts: string; tariff: string; notes: string | null; lessons: any[]; payments: any[] }) {
  return {
    id: s.id,
    name: s.name,
    avatarColor: s.avatarColor,
    contacts: s.contacts,
    tariff: s.tariff,
    notes: s.notes ?? undefined,
    lessons: s.lessons.map(mapLesson),
    payments: s.payments.map(mapPayment),
  };
}

studentsRouter.get('/', async (_req, res) => {
  try {
    const students = await prisma.student.findMany({
      include: { lessons: { orderBy: { date: 'desc' } }, payments: { orderBy: { date: 'desc' } } },
    });
    res.json(students.map(mapStudent));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

studentsRouter.get('/:id', async (req, res) => {
  try {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: { lessons: { orderBy: { date: 'desc' } }, payments: { orderBy: { date: 'desc' } } },
    });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    res.json(mapStudent(student));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch student' });
  }
});

studentsRouter.post('/', async (req, res) => {
  try {
    const body = req.body as { name: string; avatarColor: string; contacts: string; tariff: string; notes?: string };
    const s = await prisma.student.create({
      data: {
        name: body.name,
        avatarColor: body.avatarColor,
        contacts: body.contacts,
        tariff: body.tariff,
        notes: body.notes ?? null,
      },
      include: { lessons: true, payments: true },
    });
    res.status(201).json(mapStudent(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create student' });
  }
});

studentsRouter.patch('/:id', async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.name === 'string') data.name = body.name;
    if (typeof body.avatarColor === 'string') data.avatarColor = body.avatarColor;
    if (typeof body.contacts === 'string') data.contacts = body.contacts;
    if (typeof body.tariff === 'string') data.tariff = body.tariff;
    if (typeof body.notes === 'string') data.notes = body.notes;
    const s = await prisma.student.update({
      where: { id: req.params.id },
      data: data as any,
      include: { lessons: { orderBy: { date: 'desc' } }, payments: { orderBy: { date: 'desc' } } },
    });
    res.json(mapStudent(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update student' });
  }
});

studentsRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.student.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete student' });
  }
});

// Lessons (nested under student)
studentsRouter.post('/:studentId/lessons', async (req, res) => {
  try {
    const { studentId } = req.params;
    const body = req.body as { date: string; topic: string; homework?: string; controlWork?: string; testScore?: number; solvedTasks?: number[]; topicComment?: string; studentComment?: string; status?: string };
    const l = await prisma.studentLesson.create({
      data: {
        studentId,
        date: new Date(body.date),
        topic: body.topic,
        homework: body.homework ?? null,
        controlWork: body.controlWork ?? null,
        testScore: body.testScore ?? null,
        solvedTasks: body.solvedTasks ? JSON.stringify(body.solvedTasks) : null,
        topicComment: body.topicComment ?? null,
        studentComment: body.studentComment ?? null,
        status: (body.status as any) ?? 'PLANNED',
      },
    });
    res.status(201).json(mapLesson(l));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

studentsRouter.patch('/:studentId/lessons/:lessonId', async (req, res) => {
  try {
    const { lessonId } = req.params;
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.date === 'string') data.date = new Date(body.date);
    if (typeof body.topic === 'string') data.topic = body.topic;
    if (typeof body.homework === 'string') data.homework = body.homework;
    if (typeof body.controlWork === 'string') data.controlWork = body.controlWork;
    if (typeof body.testScore === 'number') data.testScore = body.testScore;
    if (Array.isArray(body.solvedTasks)) {
      data.solvedTasks = body.solvedTasks.length > 0 ? JSON.stringify(body.solvedTasks) : null;
    } else if (body.solvedTasks === null || body.solvedTasks === undefined) {
      data.solvedTasks = null;
    }
    if (typeof body.topicComment === 'string') data.topicComment = body.topicComment;
    if (typeof body.studentComment === 'string') data.studentComment = body.studentComment;
    if (typeof body.status === 'string') data.status = body.status;
    const l = await prisma.studentLesson.update({
      where: { id: lessonId },
      data: data as any,
    });
    res.json(mapLesson(l));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

studentsRouter.delete('/:studentId/lessons/:lessonId', async (req, res) => {
  try {
    await prisma.studentLesson.delete({ where: { id: req.params.lessonId } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
});

// Payments (nested under student)
studentsRouter.post('/:studentId/payments', async (req, res) => {
  try {
    const { studentId } = req.params;
    const body = req.body as { date: string; amount: number; status?: string };
    const p = await prisma.payment.create({
      data: {
        studentId,
        date: new Date(body.date),
        amount: body.amount,
        status: (body.status as any) ?? 'PENDING',
      },
    });
    res.status(201).json(mapPayment(p));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create payment' });
  }
});

studentsRouter.patch('/:studentId/payments/:paymentId', async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.date === 'string') data.date = new Date(body.date);
    if (typeof body.amount === 'number') data.amount = body.amount;
    if (typeof body.status === 'string') data.status = body.status;
    const p = await prisma.payment.update({
      where: { id: req.params.paymentId },
      data: data as any,
    });
    res.json(mapPayment(p));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

studentsRouter.delete('/:studentId/payments/:paymentId', async (req, res) => {
  try {
    await prisma.payment.delete({ where: { id: req.params.paymentId } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete payment' });
  }
});




