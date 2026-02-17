import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const eventsRouter = Router();

eventsRouter.get('/', async (_req, res) => {
  try {
    const events = await prisma.scheduleEvent.findMany({ orderBy: { start: 'asc' } });
    const mapped = events.map((e) => {
      const ev = e as any;
      let attendanceOverrides: Record<string, string> | undefined;
      let cancelledOccurrences: string[] | undefined;
      try {
        if (ev.attendanceOverrides) attendanceOverrides = JSON.parse(ev.attendanceOverrides);
        if (ev.cancelledOccurrences) cancelledOccurrences = JSON.parse(ev.cancelledOccurrences);
      } catch (_) {}
      return {
        id: e.id,
        title: e.title,
        type: e.type,
        start: e.start.toISOString(),
        end: e.end.toISOString(),
        color: e.color ?? undefined,
        comment: e.comment ?? undefined,
        attendance: e.attendance ?? undefined,
        workReport: e.workReport ?? undefined,
        linkedStudentId: e.linkedStudentId ?? undefined,
        linkedLessonId: e.linkedLessonId ?? undefined,
        linkedSportSessionId: e.linkedSportSessionId ?? undefined,
        recurrenceType: ev.recurrenceType ?? undefined,
        dayOfWeek: ev.dayOfWeek ?? undefined,
        attendanceOverrides,
        cancelledOccurrences,
      };
    });
    res.json(mapped);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

eventsRouter.post('/', async (req, res) => {
  try {
    const body = req.body as {
      title: string;
      type: string;
      start: string;
      end: string;
      color?: string;
      comment?: string;
      attendance?: string;
      workReport?: string;
      linkedStudentId?: string;
      linkedLessonId?: string;
      linkedSportSessionId?: string;
      recurrenceType?: string;
      dayOfWeek?: number;
    };
    const event = await prisma.scheduleEvent.create({
      data: {
        title: body.title,
        type: body.type as any,
        start: new Date(body.start),
        end: new Date(body.end),
        color: body.color ?? null,
        comment: body.comment ?? null,
        attendance: body.attendance ? (body.attendance as any) : null,
        workReport: body.workReport ?? null,
        linkedStudentId: body.linkedStudentId ?? null,
        linkedLessonId: body.linkedLessonId ?? null,
        linkedSportSessionId: body.linkedSportSessionId ?? null,
        recurrenceType: body.recurrenceType ?? null,
        dayOfWeek: body.dayOfWeek ?? null,
      } as any,
    });
    const ev = event as any;
    let attendanceOverrides: Record<string, string> | undefined;
    let cancelledOccurrences: string[] | undefined;
    try {
      if (ev.attendanceOverrides) attendanceOverrides = JSON.parse(ev.attendanceOverrides);
      if (ev.cancelledOccurrences) cancelledOccurrences = JSON.parse(ev.cancelledOccurrences);
    } catch (_) {}
    res.status(201).json({
      id: event.id,
      title: event.title,
      type: event.type,
      start: event.start.toISOString(),
      end: event.end.toISOString(),
      color: event.color ?? undefined,
      comment: event.comment ?? undefined,
      attendance: event.attendance ?? undefined,
      workReport: event.workReport ?? undefined,
      linkedStudentId: event.linkedStudentId ?? undefined,
      linkedLessonId: event.linkedLessonId ?? undefined,
      linkedSportSessionId: event.linkedSportSessionId ?? undefined,
      recurrenceType: ev.recurrenceType ?? undefined,
      dayOfWeek: ev.dayOfWeek ?? undefined,
      attendanceOverrides,
      cancelledOccurrences,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

eventsRouter.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.type === 'string') data.type = body.type;
    if (typeof body.attendance === 'string') data.attendance = body.attendance;
    if (typeof body.title === 'string') data.title = body.title;
    if (typeof body.start === 'string') data.start = new Date(body.start);
    if (typeof body.end === 'string') data.end = new Date(body.end);
    if (typeof body.color === 'string') data.color = body.color;
    if (typeof body.comment === 'string') data.comment = body.comment;
    if (typeof body.workReport === 'string') data.workReport = body.workReport;
    if (typeof body.recurrenceType === 'string') data.recurrenceType = body.recurrenceType;
    if ('dayOfWeek' in body) data.dayOfWeek = body.dayOfWeek == null ? null : body.dayOfWeek;
    if (body.attendanceOverrides !== undefined && body.attendanceOverrides !== null && typeof body.attendanceOverrides === 'object') {
      const current = await prisma.scheduleEvent.findUnique({ where: { id }, select: { attendanceOverrides: true } });
      const existing: Record<string, string> = {};
      try {
        if ((current as any)?.attendanceOverrides) Object.assign(existing, JSON.parse((current as any).attendanceOverrides));
      } catch (_) {}
      Object.assign(existing, body.attendanceOverrides as Record<string, string>);
      (data as any).attendanceOverrides = JSON.stringify(existing);
    }
    if (Array.isArray(body.cancelledOccurrences)) {
      (data as any).cancelledOccurrences = JSON.stringify(body.cancelledOccurrences);
    }
    if (Array.isArray(body.rescheduledOccurrences)) {
      (data as any).rescheduledOccurrences = JSON.stringify(body.rescheduledOccurrences);
    }
    const event = await prisma.scheduleEvent.update({
      where: { id },
      data: data as any,
    });
    const ev = event as any;
    let attendanceOverrides: Record<string, string> | undefined;
    let cancelledOccurrences: string[] | undefined;
    let rescheduledOccurrences: string[] | undefined;
    try {
      if ((event as any).attendanceOverrides) attendanceOverrides = JSON.parse((event as any).attendanceOverrides);
      if ((event as any).cancelledOccurrences) cancelledOccurrences = JSON.parse((event as any).cancelledOccurrences);
      if ((event as any).rescheduledOccurrences) rescheduledOccurrences = JSON.parse((event as any).rescheduledOccurrences);
    } catch (_) {}
    res.json({
      id: event.id,
      title: event.title,
      type: event.type,
      start: event.start.toISOString(),
      end: event.end.toISOString(),
      color: event.color ?? undefined,
      comment: event.comment ?? undefined,
      attendance: event.attendance ?? undefined,
      workReport: event.workReport ?? undefined,
      linkedStudentId: event.linkedStudentId ?? undefined,
      linkedLessonId: event.linkedLessonId ?? undefined,
      linkedSportSessionId: event.linkedSportSessionId ?? undefined,
      recurrenceType: ev.recurrenceType ?? undefined,
      dayOfWeek: ev.dayOfWeek ?? undefined,
      attendanceOverrides,
      cancelledOccurrences,
      rescheduledOccurrences,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

eventsRouter.delete('/:id', async (req, res) => {
  try {
    await prisma.scheduleEvent.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});




