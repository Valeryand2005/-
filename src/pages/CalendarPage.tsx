import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  Paper,
  Stack,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Tooltip
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteIcon from '@mui/icons-material/Delete';
import EventIcon from '@mui/icons-material/Event';
import dayjs, { Dayjs } from 'dayjs';
import 'dayjs/locale/ru';
import isoWeek from 'dayjs/plugin/isoWeek';
import { useQueryClient } from '@tanstack/react-query';
import { useEvents } from '../context/EventsContext';
import { useStudents } from '../context/StudentsContext';
import { useSports } from '../context/SportsContext';
import { useDeadlines } from '../context/DeadlinesContext';
import { useEventColors } from '../context/EventColorsContext';
import { EventType, ScheduleEvent, Deadline, RecurrenceType, SportSession, Student, StudentLesson } from '../types';
import AssignmentLateIcon from '@mui/icons-material/AssignmentLate';
import EditIcon from '@mui/icons-material/Edit';
import { DeadlineTask } from '../types';

/** Событие для отображения: может быть «развёрнутым» еженедельным (originalEvent — исходная запись для API) */
type DisplayEvent = ScheduleEvent & { originalEvent?: ScheduleEvent; rescheduledOccurrence?: boolean };

dayjs.extend(isoWeek);
dayjs.locale('ru');

type ViewMode = 'day' | 'week' | 'month';

const typeLabels: Record<EventType, string> = {
  UNIVERSITY: 'Пары',
  LECTURE: 'Лекция',
  LAB: 'Лаба',
  COURSE: 'Курсы',
  TUTORING: 'Репетиторство',
  PERSONAL: 'Личное',
  MAFIA: 'Мафия',
  SPORT: 'Спорт'
};

const WEEKDAY_LABELS = ['пнд', 'втр', 'срд', 'чтв', 'птн', 'суб', 'вск'];
const WEEKDAY_OPTIONS = [
  { value: 1, label: 'Понедельник' },
  { value: 2, label: 'Вторник' },
  { value: 3, label: 'Среда' },
  { value: 4, label: 'Четверг' },
  { value: 5, label: 'Пятница' },
  { value: 6, label: 'Суббота' },
  { value: 7, label: 'Воскресенье' }
];

const TIME_GRID_START = 8;
const TIME_GRID_END = 26; // 6:00 … 23:00, 0:00, 1:00 (последняя строка — до часа ночи)
const PX_PER_HOUR = 62;
const TIME_GRID_HEIGHT_PX = (TIME_GRID_END - TIME_GRID_START) * PX_PER_HOUR;

/** Минуты от startHour (6): 0:00 и 1:00 считаем как 24 и 25 час от начала сетки */
function minutesFromGridStart(hour: number, minute: number, startHour: number): number {
  let m = hour * 60 + minute - startHour * 60;
  if (m < 0) m += 24 * 60;
  return m;
}

type EventLayoutItem = {
  event: DisplayEvent;
  columnIndex: number;
  totalColumns: number;
  topPercent: number;
  heightPercent: number;
};

/** Проверяет, пересекаются ли два события по времени */
function eventsOverlap(a: DisplayEvent, b: DisplayEvent): boolean {
  const startA = dayjs(a.start).valueOf();
  const endA = dayjs(a.end).valueOf();
  const startB = dayjs(b.start).valueOf();
  const endB = dayjs(b.end).valueOf();
  return startA < endB && startB < endA;
}

/** Группы событий, которые накладываются друг на друга (транзитивно) */
function getOverlapGroups(dayEvents: DisplayEvent[]): DisplayEvent[][] {
  const events = dayEvents.filter((e) => {
    const start = dayjs(e.start);
    const end = dayjs(e.end);
    return end.isAfter(start);
  });
  if (events.length === 0) return [];
  const parent: number[] = events.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (i: number, j: number) => {
    parent[find(i)] = find(j);
  };
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      if (eventsOverlap(events[i], events[j])) union(i, j);
    }
  }
  const groups = new Map<number, DisplayEvent[]>();
  events.forEach((e, i) => {
    const root = find(i);
    const list = groups.get(root) ?? [];
    list.push(e);
    groups.set(root, list);
  });
  return Array.from(groups.values());
}

function computeDayEventLayout(
  dayEvents: DisplayEvent[],
  startHour: number,
  endHour: number
): EventLayoutItem[] {
  const totalMinutes = (endHour - startHour) * 60;
  const groups = getOverlapGroups(dayEvents);
  const result: EventLayoutItem[] = [];
  for (const group of groups) {
    const sorted = [...group].sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf());
    const columns: number[] = [];
    const groupResults: EventLayoutItem[] = [];
    for (const event of sorted) {
      const start = dayjs(event.start);
      const end = dayjs(event.end);
      const startMin = minutesFromGridStart(start.hour(), start.minute(), startHour);
      const endMin = minutesFromGridStart(end.hour(), end.minute(), startHour);
      if (endMin <= 0 || startMin >= totalMinutes) continue;
      let col = columns.findIndex((c) => c <= startMin);
      if (col === -1) {
        col = columns.length;
        columns.push(0);
      }
      columns[col] = endMin;
      const topPercent = Math.max(0, (startMin / totalMinutes) * 100);
      const heightPercent = Math.min(100 - topPercent, ((endMin - startMin) / totalMinutes) * 100);
      groupResults.push({ event, columnIndex: col, totalColumns: 1, topPercent, heightPercent });
    }
    const totalCols = columns.length;
    groupResults.forEach((r) => { r.totalColumns = totalCols; });
    result.push(...groupResults);
  }
  return result;
}

type DaySlotItem =
  | { type: 'event'; event: DisplayEvent; startMs: number; endMs: number }
  | { type: 'deadline'; deadline: Deadline; variant: 'due' | 'approaching'; startMs: number; endMs: number };

/** Слот дедлайна в расписании: либо сдача в это время, либо напоминание за 10 ч до сдачи */
type DeadlineSlot = { deadline: Deadline; displayAt: string; variant: 'due' | 'approaching' };

/** Для дедлайна возвращает слоты на указанный день: сдача (если в этот день) и «приближается» за 10 ч */
function getDeadlineSlotsForDay(deadline: Deadline, dayKey: string): DeadlineSlot[] {
  const due = dayjs(deadline.dueAt);
  const approachingAt = due.subtract(10, 'hour');
  const slots: DeadlineSlot[] = [];
  if (due.format('YYYY-MM-DD') === dayKey) {
    slots.push({ deadline, displayAt: deadline.dueAt, variant: 'due' });
  }
  if (approachingAt.format('YYYY-MM-DD') === dayKey) {
    slots.push({ deadline, displayAt: approachingAt.toISOString(), variant: 'approaching' });
  }
  return slots;
}

function slotsOverlap(a: DaySlotItem, b: DaySlotItem): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

/** Расчёт колонок только для событий (дедлайны больше не делят колонки, показываются как маркеры) */
function computeDayLayout(
  dayEvents: DisplayEvent[],
  startHour: number,
  endHour: number,
  gridHeightPx: number
): {
  eventLayouts: EventLayoutItem[];
} {
  const totalMinutes = (endHour - startHour) * 60;
  const slots: DaySlotItem[] = [];
  dayEvents.forEach((e) => {
    const start = dayjs(e.start);
    const end = dayjs(e.end);
    const startMin = minutesFromGridStart(start.hour(), start.minute(), startHour);
    const endMin = minutesFromGridStart(end.hour(), end.minute(), startHour);
    if (endMin <= 0 || startMin >= totalMinutes) return;
    slots.push({
      type: 'event',
      event: e,
      startMs: startMin * 60000,
      endMs: endMin * 60000
    });
  });
  if (slots.length === 0) return { eventLayouts: [] };
  const parent = slots.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (i: number, j: number) => {
    parent[find(i)] = find(j);
  };
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (slotsOverlap(slots[i], slots[j])) union(i, j);
    }
  }
  const groups = new Map<number, DaySlotItem[]>();
  slots.forEach((s, i) => {
    const root = find(i);
    const list = groups.get(root) ?? [];
    list.push(s);
    groups.set(root, list);
  });
  const eventLayouts: EventLayoutItem[] = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => a.startMs - b.startMs);
    const columns: number[] = [];
    const groupEventResults: EventLayoutItem[] = [];
    for (const slot of sorted) {
      const startMin = slot.startMs / 60000;
      const endMin = slot.endMs / 60000;
      let col = columns.findIndex((c) => c <= startMin);
      if (col === -1) {
        col = columns.length;
        columns.push(0);
      }
      columns[col] = endMin;
      const topPercent = Math.max(0, (startMin / totalMinutes) * 100);
      const heightPercent = Math.min(100 - topPercent, ((endMin - startMin) / totalMinutes) * 100);
      groupEventResults.push({
        event: slot.event,
        columnIndex: col,
        totalColumns: 1,
        topPercent,
        heightPercent
      });
    }
    const totalCols = columns.length;
    groupEventResults.forEach((r) => { r.totalColumns = totalCols; });
    eventLayouts.push(...groupEventResults);
  }
  return { eventLayouts };
}

/** Только позиция по времени (top, height) — для наложения блоков друг на друга в неделе */
function computeDayEventLayoutOverlap(
  dayEvents: DisplayEvent[],
  startHour: number,
  endHour: number
): Array<{ event: DisplayEvent; topPercent: number; heightPercent: number }> {
  const totalMinutes = (endHour - startHour) * 60;
  const sorted = [...dayEvents].sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf());
  const result: Array<{ event: DisplayEvent; topPercent: number; heightPercent: number }> = [];
  for (const event of sorted) {
    const start = dayjs(event.start);
    const end = dayjs(event.end);
    const startMin = minutesFromGridStart(start.hour(), start.minute(), startHour);
    const endMin = minutesFromGridStart(end.hour(), end.minute(), startHour);
    if (endMin <= 0 || startMin >= totalMinutes) continue;
    const topPercent = Math.max(0, (startMin / totalMinutes) * 100);
    const heightPercent = Math.min(100 - topPercent, ((endMin - startMin) / totalMinutes) * 100);
    result.push({ event, topPercent, heightPercent });
  }
  return result;
}

/** Разворачивает события: WEEKLY с даты внесения в расписание (e.start), ONCE — как есть, если в диапазоне. Перенесённые вхождения показываем с пометкой. */
function expandEvents(events: ScheduleEvent[], rangeStart: Dayjs, rangeEnd: Dayjs): DisplayEvent[] {
  const result: DisplayEvent[] = [];
  const oneMonthLater = dayjs().add(1, 'month').endOf('day');
  for (const e of events) {
    const recurrence = e.recurrenceType ?? 'ONCE';
    const dayOfWeek = e.dayOfWeek ?? 1;
    const cancelled = new Set(e.cancelledOccurrences ?? []);
    const rescheduled = new Set(e.rescheduledOccurrences ?? []);
    if (recurrence === 'WEEKLY') {
      const eventStartDate = dayjs(e.start).startOf('day');
      const effectiveStart = rangeStart.isBefore(eventStartDate) ? eventStartDate : rangeStart.startOf('day');
      const effectiveEnd = rangeEnd.isAfter(oneMonthLater) ? oneMonthLater : rangeEnd;
      let d = effectiveStart.startOf('day');
      while (d.isBefore(effectiveEnd) || d.isSame(effectiveEnd, 'day')) {
        const dateKey = d.format('YYYY-MM-DD');
        if (d.isoWeekday() === dayOfWeek) {
          if (cancelled.has(dateKey)) {
            d = d.add(1, 'day');
            continue;
          }
          const start = d.hour(dayjs(e.start).hour()).minute(dayjs(e.start).minute()).second(0, 0);
          const end = d.hour(dayjs(e.end).hour()).minute(dayjs(e.end).minute()).second(0, 0);
          const occurrenceAttendance = e.attendanceOverrides?.[dateKey] ?? e.attendance ?? 'UNKNOWN';
          result.push({
            ...e,
            id: `${e.id}_${dateKey}`,
            start: start.toISOString(),
            end: end.toISOString(),
            attendance: occurrenceAttendance,
            originalEvent: e,
            rescheduledOccurrence: rescheduled.has(dateKey)
          });
        }
        d = d.add(1, 'day');
      }
    } else {
      const d = dayjs(e.start);
      if ((d.isAfter(rangeStart) || d.isSame(rangeStart, 'day')) && (d.isBefore(rangeEnd) || d.isSame(rangeEnd, 'day'))) {
        result.push({ ...e });
      }
    }
  }
  return result;
}

const DEADLINE_COLOR = '#DC2626';
const DEADLINE_BG = '#FEE2E2';
const APPROACHING_COLOR = '#EA580C';
const APPROACHING_BG = '#FFEDD5';

/** Маленький маркер дедлайна — показывает количество дедлайнов, открывается по клику */
const DeadlineMarker: React.FC<{
  deadlines: Array<{ deadline: Deadline; variant: 'due' | 'approaching' }>;
  onClick: () => void;
}> = ({ deadlines, onClick }) => {
  // Определяем цвет: если есть хотя бы один "due", используем красный, иначе оранжевый
  const hasDue = deadlines.some((d) => d.variant === 'due');
  const color = hasDue ? DEADLINE_COLOR : APPROACHING_COLOR;
  const count = deadlines.length;
  
  return (
    <Chip
      icon={<AssignmentLateIcon sx={{ fontSize: 14, color: '#fff' }} />}
      label={count > 1 ? count : '!'}
      onClick={onClick}
      sx={{
        height: 20,
        fontSize: '0.7rem',
        fontWeight: 700,
        bgcolor: color,
        color: '#fff',
        cursor: 'pointer',
        '&:hover': { bgcolor: color, opacity: 0.9 },
        '& .MuiChip-icon': { color: '#fff', marginLeft: '4px' },
        '& .MuiChip-label': { paddingLeft: '4px', paddingRight: '6px' }
      }}
      title={count > 1 ? `${count} дедлайнов` : deadlines[0]?.deadline.title}
    />
  );
};

const DeadlineCard: React.FC<{
  deadline: Deadline;
  compact?: boolean;
  monthOnly?: boolean;
  variant?: 'due' | 'approaching';
}> = ({ deadline, compact, monthOnly, variant = 'due' }) => {
  const due = dayjs(deadline.dueAt);
  const isApproaching = variant === 'approaching';
  const color = isApproaching ? APPROACHING_COLOR : DEADLINE_COLOR;
  const bg = isApproaching ? APPROACHING_BG : DEADLINE_BG;
  if (monthOnly) {
    return (
      <Paper
        sx={{
          p: 0.75,
          mb: 0.5,
          borderRadius: 2,
          backgroundColor: bg,
          border: `1px solid ${color}40`,
          '&:hover': { opacity: 0.9 }
        }}
      >
        <Typography variant="caption" noWrap display="block" sx={{ color, fontWeight: 600 }}>
          {isApproaching ? '≈ ' : ''}{deadline.title}
        </Typography>
      </Paper>
    );
  }
  if (compact) {
    return (
      <Paper
        sx={{
          p: 1,
          mb: 0.5,
          borderRadius: 2,
          backgroundColor: bg,
          border: `1px solid ${color}40`
        }}
      >
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <AssignmentLateIcon sx={{ fontSize: 14, color }} />
          {!isApproaching && (
            <Typography variant="caption" fontWeight={600} sx={{ color }}>
              {due.format('HH:mm')}
            </Typography>
          )}
          {isApproaching && (
            <Typography variant="caption" fontWeight={600} sx={{ color }}>
              Через 10 ч
            </Typography>
          )}
        </Stack>
        <Typography variant="body2" noWrap sx={{ color }}>
          {isApproaching ? 'Приближается: ' : ''}{deadline.title}
        </Typography>
        {isApproaching && (
          <Typography variant="caption" sx={{ color, opacity: 0.9 }}>
            Сдача {due.format('D MMM HH:mm')}
          </Typography>
        )}
      </Paper>
    );
  }
  return (
    <Paper
      sx={{
        p: 2,
        mb: 1.5,
        borderRadius: 2,
        backgroundColor: bg,
        border: `1px solid ${color}40`,
        boxShadow: 'none'
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1}>
        <AssignmentLateIcon sx={{ color }} />
        <Box>
          <Typography variant="subtitle1" fontWeight={600} sx={{ color }}>
            {isApproaching ? 'Приближается дедлайн: ' : ''}{deadline.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isApproaching ? `Сдача через 10 ч: ${due.format('D MMMM HH:mm')}` : `Дедлайн: ${due.format('HH:mm')}`}
            {deadline.subject && ` • ${deadline.subject}`}
          </Typography>
        </Box>
      </Stack>
    </Paper>
  );
};

const EventCard: React.FC<{
  event: DisplayEvent;
  onAttendanceChange: (eventId: string, attendance: 'PRESENT' | 'ABSENT' | 'UNKNOWN', occurrenceDate?: string, currentOverrides?: Record<string, 'PRESENT' | 'ABSENT' | 'UNKNOWN'>) => void;
  onEdit?: (event: ScheduleEvent) => void;
  onDelete?: (eventId: string, occurrenceDate?: string, currentCancelled?: string[]) => void;
  onReschedule?: (event: DisplayEvent) => void;
  compact?: boolean;
  monthOnly?: boolean;
  fillHeight?: boolean;
  narrow?: boolean;
}> = ({ event, onAttendanceChange, onEdit, onDelete, onReschedule, compact, monthOnly, fillHeight, narrow }) => {
  const sourceEvent = event.originalEvent ?? event;
  const start = dayjs(event.start);
  const end = dayjs(event.end);
  const isWeeklyOccurrence = !!(sourceEvent.recurrenceType === 'WEEKLY' && event.originalEvent && event.id !== sourceEvent.id);
  const occurrenceDate = isWeeklyOccurrence ? start.format('YYYY-MM-DD') : undefined;
  const attendance = event.attendance ?? sourceEvent.attendance ?? 'UNKNOWN';
  const { colors: typeColors, defaultColors: defaultTypeColors } = useEventColors();
  const { students } = useStudents();
  const lesson = sourceEvent.linkedLessonId
    ? students
        .find((s) => s.id === sourceEvent.linkedStudentId)
        ?.lessons.find((l) => l.id === sourceEvent.linkedLessonId)
    : undefined;
  const isRescheduled = lesson?.status === 'RESCHEDULED' || event.rescheduledOccurrence === true;
  const baseColor = event.color ?? typeColors[event.type] ?? defaultTypeColors[event.type];
  const color = isRescheduled ? '#DC2626' : baseColor;
  const bgColor = isRescheduled ? '#FEE2E2' : color + '45';
  const isWeekly = (sourceEvent.recurrenceType ?? 'ONCE') === 'WEEKLY';

  const getAttendanceLabel = () => {
    if (attendance === 'PRESENT') return 'Был';
    if (attendance === 'ABSENT') return 'Не был';
    return '—';
  };

  if (monthOnly) {
    return (
      <Paper
        sx={{
          p: 0.75,
          mb: 0.5,
          borderRadius: 2,
          backgroundColor: bgColor,
          border: `1px solid ${color}40`,
          '&:hover': { opacity: 0.9 }
        }}
      >
        <Typography variant="caption" noWrap display="block" color="text.primary">
          {event.title}
        </Typography>
        {isRescheduled && (
          <Chip label="Перенесено" size="small" sx={{ mt: 0.25, height: 18, fontSize: '0.65rem', bgcolor: '#FEE2E2', color: '#DC2626' }} />
        )}
      </Paper>
    );
  }

  if (compact) {
    const isNarrow = narrow === true;
    const timeSize = isNarrow ? 12 : 16;
    const titleSize = isNarrow ? 12 : 17;
    const cycleAttendance = () => {
      const next = attendance === 'UNKNOWN' ? 'PRESENT' : attendance === 'PRESENT' ? 'ABSENT' : 'UNKNOWN';
      onAttendanceChange(sourceEvent.id, next, occurrenceDate, sourceEvent.attendanceOverrides);
    };
    const AttendanceIcon = attendance === 'PRESENT' ? CheckCircleIcon : attendance === 'ABSENT' ? CancelIcon : HelpOutlineIcon;
    const attendanceColor = attendance === 'PRESENT' ? '#22C55E' : attendance === 'ABSENT' ? '#EF4444' : 'text.secondary';
    return (
      <Paper
        sx={{
          p: 0.5,
          pr: 3.5,
          mb: 0.5,
          borderRadius: 1.5,
          backgroundColor: bgColor,
          border: `1px solid ${color}40`,
          position: 'relative',
          '&:hover': { opacity: 0.9 },
          height: '100%',
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          ...(fillHeight && { height: '100%', minHeight: '100%' })
        }}
      >
        <Tooltip title={getAttendanceLabel() + ' (клик — сменить)'}>
          <IconButton
          size="small"
            onClick={(e) => { e.stopPropagation(); cycleAttendance(); }}
          sx={{
              position: 'absolute',
              top: 4,
              right: 4,
              p: 0.25,
              bgcolor: 'background.paper',
              boxShadow: 1,
              '&:hover': { bgcolor: 'action.hover' },
              '& .MuiSvgIcon-root': { fontSize: isNarrow ? 14 : 16 }
            }}
          >
            <AttendanceIcon sx={{ color: attendanceColor }} />
          </IconButton>
        </Tooltip>
        <Box sx={{ minWidth: 0, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Typography variant="caption" fontWeight={600} sx={{ fontSize: timeSize, color: 'text.primary', lineHeight: 1.2 }} noWrap>
            {start.format('HH:mm')} – {end.format('HH:mm')}
          </Typography>
          <Typography variant="body2" sx={{ fontSize: titleSize, lineHeight: 1.25, wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {event.title}
          </Typography>
          {isRescheduled && (
            <Chip label="Перенесено" size="small" sx={{ mt: 0.25, alignSelf: 'flex-start', height: 18, fontSize: '0.65rem', bgcolor: '#FEE2E2', color: '#DC2626' }} />
          )}
          {(onEdit || onDelete || onReschedule) && (
            <Stack direction="row" spacing={0.25} sx={{ mt: 'auto', alignSelf: 'flex-end', flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
              {onEdit && (
                <IconButton size="small" sx={{ p: 0.2 }} onClick={() => onEdit(sourceEvent)} title="Редактировать">
                  <EditIcon sx={{ fontSize: 14 }} />
                </IconButton>
              )}
              {onReschedule && (
                <IconButton size="small" sx={{ p: 0.2 }} onClick={() => onReschedule(event)} title="Перенести">
                  <EventIcon sx={{ fontSize: 14 }} />
                </IconButton>
              )}
              {onDelete && (
                <IconButton size="small" color="error" sx={{ p: 0.2 }} onClick={() => onDelete(sourceEvent.id, occurrenceDate, sourceEvent.cancelledOccurrences)} title="Удалить">
                  <DeleteIcon sx={{ fontSize: 14 }} />
                </IconButton>
              )}
            </Stack>
          )}
        </Box>
      </Paper>
    );
  }

  return (
    <Paper
      sx={{
        p: 2,
        mb: 1.5,
        borderRadius: 2,
        backgroundColor: bgColor,
        border: `1px solid ${color}40`,
        boxShadow: 'none'
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Box>
          <Typography variant="subtitle1" fontWeight={600}>
            {event.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {start.format('HH:mm')} – {end.format('HH:mm')}
          </Typography>
          {isRescheduled && (
            <Chip label="Перенесено" size="small" sx={{ mt: 0.5, bgcolor: '#FEE2E2', color: '#DC2626' }} />
          )}
        </Box>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Tooltip title="Присутствовал">
            <IconButton size="small" onClick={() => onAttendanceChange(sourceEvent.id, 'PRESENT', occurrenceDate, sourceEvent.attendanceOverrides)}>
              <CheckCircleIcon
                fontSize="small"
                sx={{ color: attendance === 'PRESENT' ? '#22C55E' : 'action.disabled' }}
              />
            </IconButton>
          </Tooltip>
          <Tooltip title="Отсутствовал">
            <IconButton size="small" onClick={() => onAttendanceChange(sourceEvent.id, 'ABSENT', occurrenceDate, sourceEvent.attendanceOverrides)}>
              <CancelIcon
                fontSize="small"
                sx={{ color: attendance === 'ABSENT' ? '#EF4444' : 'action.disabled' }}
              />
            </IconButton>
          </Tooltip>
          <Tooltip title="Сбросить">
            <IconButton size="small" onClick={() => onAttendanceChange(sourceEvent.id, 'UNKNOWN', occurrenceDate, sourceEvent.attendanceOverrides)}>
              <HelpOutlineIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {onEdit && (
            <Tooltip title="Редактировать">
              <IconButton size="small" onClick={() => onEdit(sourceEvent)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {onReschedule && (
            <Tooltip title="Перенести">
              <IconButton size="small" onClick={() => onReschedule(event)}>
                <EventIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {onDelete && (
            <Tooltip title="Удалить">
              <IconButton size="small" color="error" onClick={() => onDelete(sourceEvent.id, occurrenceDate, sourceEvent.cancelledOccurrences)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Typography variant="body2" color={attendance === 'PRESENT' ? 'success.main' : 'text.secondary'}>
            {getAttendanceLabel()}
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  );
};

export const CalendarPage: React.FC = () => {
  const { events, updateAttendance, deleteEvent, addEvent, updateEvent } = useEvents();
  const queryClient = useQueryClient();
  const { students, updateStudent, getStudentById, addLesson, updateLesson } = useStudents();
  const { sessions, updateSession, addSession } = useSports();
  const { deadlines, updateDeadline } = useDeadlines();
  const [viewingDeadlines, setViewingDeadlines] = useState<Array<{ deadline: Deadline; variant: 'due' | 'approaching' }> | null>(null);

  const handleToggleViewingTask = (deadlineId: string, taskId: string) => {
    const d = deadlines.find((dl) => dl.id === deadlineId);
    if (!d) return;
    const currentTasks: DeadlineTask[] = d.tasks ?? [];
    const nextTasks = currentTasks.map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t
    );
    updateDeadline(deadlineId, { tasks: nextTasks });
    setViewingDeadlines((prev) =>
      prev ? prev.map((item) =>
        item.deadline.id === deadlineId
          ? { ...item, deadline: { ...item.deadline, tasks: nextTasks } }
          : item
      ) : null
    );
  };
  const { colors: typeColors, defaultColors: defaultTypeColors } = useEventColors();
  const [mode, setMode] = useState<ViewMode>('week');
  const [currentDate, setCurrentDate] = useState<Dayjs>(dayjs());
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<ScheduleEvent | null>(null);
  const [editForm, setEditForm] = useState({
    title: '',
    type: 'LECTURE' as EventType,
    recurrenceType: 'ONCE' as RecurrenceType,
    dayOfWeek: 1,
    date: '',
    startTime: '',
    endTime: ''
  });
  const [rescheduleEvent, setRescheduleEvent] = useState<DisplayEvent | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', startTime: '', endTime: '' });
  const [newEvent, setNewEvent] = useState<{
    title: string;
    type: EventType;
    recurrenceType: RecurrenceType;
    dayOfWeek: number;
    date: string;
    startTime: string;
    endTime: string;
  }>(() => ({
    title: '',
    type: 'LECTURE',
    recurrenceType: 'ONCE',
    dayOfWeek: 1,
    date: dayjs().format('YYYY-MM-DD'),
    startTime: '10:00',
    endTime: '11:00'
  }));

  const handleModeChange = (_: unknown, value: ViewMode | null) => {
    if (value) setMode(value);
  };

  const weekStart = useMemo(
    () => currentDate.startOf('isoWeek'),
    [currentDate, mode]
  );

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day'));
  }, [weekStart]);

  const rangeStart = useMemo(() => {
    if (mode === 'day') return currentDate.startOf('day');
    if (mode === 'week') return weekStart;
    return currentDate.startOf('month');
  }, [mode, currentDate, weekStart]);

  const rangeEnd = useMemo(() => {
    if (mode === 'day') return currentDate.endOf('day');
    if (mode === 'week') return weekStart.add(6, 'day');
    return currentDate.endOf('month');
  }, [mode, currentDate, weekStart]);

  const filteredEvents = useMemo(() => {
    return expandEvents(events, rangeStart, rangeEnd);
  }, [events, rangeStart, rangeEnd]);

  const filteredDeadlines = useMemo(() => {
    if (mode === 'day') {
      return deadlines.filter((d) => dayjs(d.dueAt).isSame(currentDate, 'day'));
    }
    if (mode === 'week') {
      const endOfWeek = weekStart.add(6, 'day');
      return deadlines.filter((d) => {
        const dDay = dayjs(d.dueAt);
        return (dDay.isAfter(weekStart, 'day') || dDay.isSame(weekStart, 'day')) &&
          (dDay.isBefore(endOfWeek, 'day') || dDay.isSame(endOfWeek, 'day'));
      });
    }
    const startOfMonth = currentDate.startOf('month');
    const endOfMonth = currentDate.endOf('month');
    return deadlines.filter((d) => {
      const dDay = dayjs(d.dueAt);
      return (dDay.isAfter(startOfMonth, 'day') || dDay.isSame(startOfMonth, 'day')) &&
        (dDay.isBefore(endOfMonth, 'day') || dDay.isSame(endOfMonth, 'day'));
    });
  }, [mode, currentDate, deadlines, weekStart]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, ScheduleEvent[]>();
    filteredEvents.forEach((e) => {
      const key = dayjs(e.start).format('YYYY-MM-DD');
      const arr = map.get(key) ?? [];
      arr.push(e);
      map.set(key, arr);
    });
    filteredEvents.forEach((e) => {
      const key = dayjs(e.start).format('YYYY-MM-DD');
      const arr = map.get(key) ?? [];
      arr.sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf());
    });
    return map;
  }, [filteredEvents]);

  const deadlinesByDay = useMemo(() => {
    const map = new Map<string, Deadline[]>();
    filteredDeadlines.forEach((d) => {
      const key = dayjs(d.dueAt).format('YYYY-MM-DD');
      const arr = map.get(key) ?? [];
      arr.push(d);
      map.set(key, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => dayjs(a.dueAt).valueOf() - dayjs(b.dueAt).valueOf()));
    return map;
  }, [filteredDeadlines]);

  /** По дням видимого диапазона: слоты дедлайнов (сдача + «приближается» за 10 ч) */
  const deadlineSlotsByDay = useMemo(() => {
    const map = new Map<string, DeadlineSlot[]>();
    let d = rangeStart.startOf('day');
    const end = rangeEnd.startOf('day');
    while (d.isBefore(end) || d.isSame(end, 'day')) {
      const key = d.format('YYYY-MM-DD');
      for (const dl of deadlines) {
        const slots = getDeadlineSlotsForDay(dl, key);
        if (slots.length) map.set(key, [...(map.get(key) ?? []), ...slots]);
      }
      d = d.add(1, 'day');
    }
    map.forEach((arr) => arr.sort((a, b) => dayjs(a.displayAt).valueOf() - dayjs(b.displayAt).valueOf()));
    return map;
  }, [deadlines, rangeStart, rangeEnd]);

  const monthGrid = useMemo(() => {
    const start = currentDate.startOf('month').startOf('isoWeek');
    const weeks: Dayjs[][] = [];
    let week: Dayjs[] = [];
    for (let i = 0; i < 42; i++) {
      week.push(start.add(i, 'day'));
      if (week.length === 7) {
        weeks.push(week);
        week = [];
      }
    }
    return weeks;
  }, [currentDate]);

  const handlePrev = () => {
    if (mode === 'day') setCurrentDate((d) => d.subtract(1, 'day'));
    if (mode === 'week') setCurrentDate((d) => d.subtract(1, 'week'));
    if (mode === 'month') setCurrentDate((d) => d.subtract(1, 'month'));
  };

  const handleNext = () => {
    if (mode === 'day') setCurrentDate((d) => d.add(1, 'day'));
    if (mode === 'week') setCurrentDate((d) => d.add(1, 'week'));
    if (mode === 'month') setCurrentDate((d) => d.add(1, 'month'));
  };

  const handleOpenDialog = () => {
    setNewEvent({
      title: '',
      type: 'LECTURE',
      recurrenceType: 'ONCE',
      dayOfWeek: currentDate.isoWeekday(),
      date: currentDate.format('YYYY-MM-DD'),
      startTime: '10:00',
      endTime: '11:00',
      linkedStudentId: ''
    });
    setIsDialogOpen(true);
  };

  const handleCreateEvent = async () => {
    if (!newEvent.title.trim()) return;
    if (newEvent.type === 'TUTORING' && !newEvent.linkedStudentId?.trim()) {
      alert('Выберите ученика, чтобы занятие появилось в карточке ученика.');
      return;
    }
    try {
      const [startH, startM] = newEvent.startTime.split(':').map(Number);
      const [endH, endM] = newEvent.endTime.split(':').map(Number);
      let start: Dayjs;
      let end: Dayjs;
      if (newEvent.recurrenceType === 'WEEKLY') {
        const ref = currentDate.startOf('isoWeek').add(newEvent.dayOfWeek - 1, 'day');
        start = ref.hour(startH).minute(startM).second(0, 0);
        end = ref.hour(endH).minute(endM).second(0, 0);
      } else {
        start = dayjs(`${newEvent.date}T${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}`);
        end = dayjs(`${newEvent.date}T${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`);
      }
      const payload: Omit<ScheduleEvent, 'id'> = {
      title: newEvent.title.trim(),
      type: newEvent.type,
      start: start.toISOString(),
      end: end.toISOString(),
        color: typeColors[newEvent.type] || defaultTypeColors[newEvent.type] || defaultTypeColors.LECTURE
      };
      if (newEvent.recurrenceType === 'WEEKLY') {
        payload.recurrenceType = 'WEEKLY';
        payload.dayOfWeek = newEvent.dayOfWeek;
      }
      const durationHours = Math.round((end.valueOf() - start.valueOf()) / (60 * 60 * 1000) * 10) / 10 || 1;
      if (newEvent.type === 'SPORT' && newEvent.recurrenceType === 'ONCE') {
        const session = await addSession({
          date: start.toISOString(),
          title: newEvent.title.trim(),
          durationHours,
          attended: null
        });
        payload.linkedSportSessionId = session.id;
        queryClient.setQueryData<SportSession[]>(
          ['sports', 'sessions'],
          (prev) => {
            const rest = (prev || []).filter((p) => p.id !== session.id);
            return [session, ...rest];
          }
        );
      }
      if (newEvent.type === 'SPORT' && newEvent.recurrenceType === 'WEEKLY') {
        let firstOccurrence = start;
        if (firstOccurrence.isBefore(dayjs(), 'minute')) firstOccurrence = firstOccurrence.add(1, 'week');
        const newSessions: SportSession[] = [];
        for (let w = 0; w < 5; w++) {
          const d = firstOccurrence.add(w, 'week');
          const session = await addSession({
            date: d.toISOString(),
            title: newEvent.title.trim(),
            durationHours,
            attended: null
          });
          newSessions.push(session);
        }
        queryClient.setQueryData<SportSession[]>(
          ['sports', 'sessions'],
          (prev) => {
            const ids = new Set(newSessions.map((s) => s.id));
            const rest = (prev || []).filter((p) => !ids.has(p.id));
            return [...newSessions, ...rest];
          }
        );
      }
      if (newEvent.type === 'TUTORING' && newEvent.recurrenceType === 'ONCE' && newEvent.linkedStudentId) {
        const lesson = await addLesson(newEvent.linkedStudentId, {
          date: start.toISOString(),
          topic: newEvent.title.trim(),
          status: 'PLANNED'
        });
        payload.linkedStudentId = newEvent.linkedStudentId;
        payload.linkedLessonId = lesson.id;
        queryClient.setQueryData<Student[]>(['students'], (prev) => {
          if (!prev) return prev;
          return prev.map((s) =>
            s.id === newEvent.linkedStudentId ? { ...s, lessons: [lesson, ...s.lessons.filter((l) => l.id !== lesson.id)] } : s
          );
        });
        await queryClient.refetchQueries({ queryKey: ['students'] });
      }
      if (newEvent.type === 'TUTORING' && newEvent.recurrenceType === 'WEEKLY' && newEvent.linkedStudentId) {
        let firstOccurrence = start;
        if (firstOccurrence.isBefore(dayjs(), 'minute')) firstOccurrence = firstOccurrence.add(1, 'week');
        const newLessons: StudentLesson[] = [];
        for (let w = 0; w < 5; w++) {
          const d = firstOccurrence.add(w, 'week');
          const lesson = await addLesson(newEvent.linkedStudentId, {
            date: d.toISOString(),
            topic: newEvent.title.trim(),
            status: 'PLANNED'
          });
          newLessons.push(lesson);
        }
        queryClient.setQueryData<Student[]>(['students'], (prev) => {
          if (!prev) return prev;
          const ids = new Set(newLessons.map((l) => l.id));
          return prev.map((s) =>
            s.id === newEvent.linkedStudentId
              ? {
                  ...s,
                  lessons: [...newLessons, ...s.lessons.filter((l) => !ids.has(l.id))]
                }
              : s
          );
        });
        await queryClient.refetchQueries({ queryKey: ['students'] });
      }
      await addEvent(payload);
    setIsDialogOpen(false);
    } catch (err) {
      console.error('Ошибка при создании занятия:', err);
      alert('Не удалось сохранить занятие. Проверьте консоль и что бэкенд запущен.');
    }
  };

  const handleOpenEdit = (event: ScheduleEvent) => {
    setEditingEvent(event);
    setEditForm({
      title: event.title,
      type: event.type,
      recurrenceType: (event.recurrenceType as RecurrenceType) ?? 'ONCE',
      dayOfWeek: event.dayOfWeek ?? dayjs(event.start).isoWeekday(),
      date: dayjs(event.start).format('YYYY-MM-DD'),
      startTime: dayjs(event.start).format('HH:mm'),
      endTime: dayjs(event.end).format('HH:mm')
    });
  };

  const handleSaveEdit = () => {
    if (!editingEvent) return;
    let start: Dayjs;
    let end: Dayjs;
    if (editForm.recurrenceType === 'WEEKLY') {
      const ref = currentDate.startOf('isoWeek').add(editForm.dayOfWeek - 1, 'day');
      start = ref.hour(dayjs(`2000-01-01T${editForm.startTime}`).hour()).minute(dayjs(`2000-01-01T${editForm.startTime}`).minute()).second(0, 0);
      end = ref.hour(dayjs(`2000-01-01T${editForm.endTime}`).hour()).minute(dayjs(`2000-01-01T${editForm.endTime}`).minute()).second(0, 0);
    } else {
      start = dayjs(`${editForm.date}T${editForm.startTime}`);
      end = dayjs(`${editForm.date}T${editForm.endTime}`);
    }
    updateEvent(editingEvent.id, {
      title: editForm.title.trim(),
      type: editForm.type,
      start: start.toISOString(),
      end: end.toISOString(),
      color: typeColors[editForm.type] || defaultTypeColors[editForm.type] || defaultTypeColors.LECTURE,
      recurrenceType: editForm.recurrenceType,
      dayOfWeek: editForm.recurrenceType === 'WEEKLY' ? editForm.dayOfWeek : null
    });
    setEditingEvent(null);
  };

  const handleOpenReschedule = (event: DisplayEvent) => {
    setRescheduleEvent(event);
    setRescheduleForm({
      date: dayjs(event.start).format('YYYY-MM-DD'),
      startTime: dayjs(event.start).format('HH:mm'),
      endTime: dayjs(event.end).format('HH:mm')
    });
  };

  const handleRescheduleSave = async () => {
    if (!rescheduleEvent) return;
    const start = dayjs(`${rescheduleForm.date}T${rescheduleForm.startTime}`);
    const end = dayjs(`${rescheduleForm.date}T${rescheduleForm.endTime}`);
    const baseEvent = rescheduleEvent.originalEvent ?? rescheduleEvent;
    const baseId = baseEvent.id;
    const occurrenceDate = dayjs(rescheduleEvent.start).format('YYYY-MM-DD');
    const isWeekly = baseEvent.recurrenceType === 'WEEKLY';

    if (rescheduleEvent.linkedStudentId && rescheduleEvent.linkedLessonId) {
      const student = getStudentById(rescheduleEvent.linkedStudentId);
      const lesson = student?.lessons.find((l) => l.id === rescheduleEvent.linkedLessonId);
      if (student && lesson) {
        updateLesson(student.id, lesson.id, { status: 'RESCHEDULED' });
        const newLesson = await addLesson(student.id, {
          date: start.toISOString(),
          topic: '',
          homework: lesson.homework,
          controlWork: lesson.controlWork,
          testScore: lesson.testScore ?? undefined,
          topicComment: lesson.topicComment,
          studentComment: lesson.studentComment,
          status: 'PLANNED'
        });
        await addEvent({
          title: rescheduleEvent.title,
          type: 'TUTORING',
          start: start.toISOString(),
          end: end.toISOString(),
          color: rescheduleEvent.color ?? typeColors['TUTORING'],
          linkedStudentId: student.id,
          linkedLessonId: newLesson.id
        });
        if (isWeekly) {
          const rescheduled = baseEvent.rescheduledOccurrences ?? [];
          const nextRescheduled = rescheduled.includes(occurrenceDate) ? rescheduled : [...rescheduled, occurrenceDate];
          updateEvent(baseId, { rescheduledOccurrences: nextRescheduled });
        } else {
          deleteEvent(baseId);
        }
      }
    } else if (baseEvent.linkedSportSessionId) {
      const session = sessions.find((s) => s.id === baseEvent.linkedSportSessionId);
      if (session) {
        updateSession(session.id, { attended: null });
        const newSession = await addSession({
          title: session.title,
          date: start.toISOString(),
          durationHours: session.durationHours,
          attended: null
        });
        await addEvent({
          title: newSession.title,
          type: 'SPORT',
          start: start.toISOString(),
          end: end.toISOString(),
          color: typeColors['SPORT'],
          linkedSportSessionId: newSession.id
        });
        if (isWeekly) {
          const rescheduled = baseEvent.rescheduledOccurrences ?? [];
          const nextRescheduled = rescheduled.includes(occurrenceDate) ? rescheduled : [...rescheduled, occurrenceDate];
          updateEvent(baseId, { rescheduledOccurrences: nextRescheduled });
        } else {
          deleteEvent(baseId);
        }
      }
    } else {
      // Для обычных событий (без привязки к уроку/спорту)
      if (isWeekly) {
        // Для WEEKLY: помечаем старое вхождение как перенесённое и создаём разовое на новую дату
        const rescheduled = baseEvent.rescheduledOccurrences ?? [];
        const nextRescheduled = rescheduled.includes(occurrenceDate) ? rescheduled : [...rescheduled, occurrenceDate];
        updateEvent(baseId, { rescheduledOccurrences: nextRescheduled });
        await addEvent({
          title: rescheduleEvent.title,
          type: rescheduleEvent.type,
          start: start.toISOString(),
          end: end.toISOString(),
          color: rescheduleEvent.color,
          comment: rescheduleEvent.comment,
          recurrenceType: 'ONCE'
        });
      } else {
        // Для разовых событий: просто обновляем дату и время
        updateEvent(baseId, { start: start.toISOString(), end: end.toISOString() });
      }
    }
    setRescheduleEvent(null);
  };

  const today = dayjs();

  return (
    <Box>
      <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
        Календарь
      </Typography>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <IconButton size="small" onClick={handlePrev} title="Назад">
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="subtitle1" fontWeight={600} sx={{ minWidth: 200, textAlign: 'center' }}>
            {mode === 'day' && currentDate.format('D MMMM YYYY')}
            {mode === 'week' && `${weekStart.format('D')} – ${weekStart.add(6, 'day').format('D MMMM YYYY')}`}
            {mode === 'month' && currentDate.format('MMMM YYYY')}
          </Typography>
          <IconButton size="small" onClick={handleNext} title="Вперёд">
            <ChevronRightIcon />
          </IconButton>
          <Button
            size="small"
            variant="outlined"
            onClick={() => setCurrentDate(dayjs())}
            sx={{ textTransform: 'none', ml: 0.5 }}
          >
            Сегодня
          </Button>
        </Stack>
        <Stack direction="row" alignItems="center" spacing={1}>
        <ToggleButtonGroup
          size="small"
          value={mode}
          exclusive
          onChange={handleModeChange}
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none' } }}
        >
          <ToggleButton value="day">День</ToggleButton>
          <ToggleButton value="week">Неделя</ToggleButton>
          <ToggleButton value="month">Месяц</ToggleButton>
        </ToggleButtonGroup>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenDialog}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
          >
            Добавить занятие
          </Button>
        </Stack>
      </Stack>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3 }}>
        {mode === 'day' && (
          <Box>
            <Typography variant="h6" fontWeight={600} sx={{ mb: 2 }}>
              {currentDate.format('D MMMM YYYY')}, {currentDate.format('dddd')}
            </Typography>
            {(() => {
              const daySlots = deadlineSlotsByDay.get(currentDate.format('YYYY-MM-DD')) ?? [];
              const hasContent = filteredEvents.length > 0 || daySlots.length > 0;
              if (!hasContent) {
                return (
                  <Typography variant="body2" color="text.secondary">
                    На этот день занятий и дедлайнов пока нет.
                  </Typography>
                );
              }
              return (
                <>
                  {/* Маркер дедлайнов вверху — один маркер для всех дедлайнов дня */}
                  {daySlots.length > 0 && (
                    <Box sx={{ mb: 2 }}>
                      <DeadlineMarker
                        deadlines={daySlots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant }))}
                        onClick={() => setViewingDeadlines(daySlots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant })))}
                      />
                    </Box>
                  )}
                  {[...filteredEvents]
                    .sort((a, b) => dayjs(a.start).valueOf() - dayjs(b.start).valueOf())
                    .map((e) => (
                      <EventCard key={e.id} event={e} onAttendanceChange={updateAttendance} onEdit={handleOpenEdit} onDelete={deleteEvent} onReschedule={handleOpenReschedule} compact={false} />
                    ))}
                </>
              );
            })()}
          </Box>
        )}

        {mode === 'week' && (
          <Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', gap: 0, mb: 0 }}>
              <Box sx={{ borderRight: '1px solid', borderColor: 'divider', p: 0.5 }} />
              {weekDays.map((d) => (
                <Typography
                  key={d.format()}
                  variant="body2"
                  fontWeight={d.isSame(today, 'day') ? 700 : 400}
                  color={d.isSame(today, 'day') ? 'primary.main' : 'text.primary'}
                  sx={{ textAlign: 'center', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}
                >
                  {WEEKDAY_LABELS[d.isoWeekday() - 1]} {d.format('D')}
                </Typography>
              ))}
            </Box>
            <Box sx={{ maxHeight: '70vh', overflowY: 'auto', overflowX: 'hidden' }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '52px repeat(7, 1fr)', gap: 0 }}>
              <Box sx={{ borderRight: '1px solid', borderColor: 'divider', py: 0.5 }}>
                {Array.from({ length: TIME_GRID_END - TIME_GRID_START }, (_, i) => {
                  const hour = TIME_GRID_START + i;
                  const labelHour = hour >= 24 ? hour - 24 : hour;
                  return (
                    <Box key={i} sx={{ height: PX_PER_HOUR, display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-end', pr: 1 }}>
                      <Typography variant="caption" color="text.secondary">
                        {String(labelHour).padStart(2, '0')}:00
                      </Typography>
                    </Box>
                  );
                })}
              </Box>
              {weekDays.map((d) => {
                const key = d.format('YYYY-MM-DD');
                const dayEvents = eventsByDay.get(key) ?? [];
                const dayDeadlineSlots = deadlineSlotsByDay.get(key) ?? [];
                const { eventLayouts } = computeDayLayout(
                  dayEvents,
                  TIME_GRID_START,
                  TIME_GRID_END,
                  TIME_GRID_HEIGHT_PX
                );
                const gap = 2;
                const widthDeductionFor = (totalColumns: number) => (2 * 2 + gap * (totalColumns - 1)) / totalColumns;
                return (
                  <Box
                    key={key}
                    sx={{
                      position: 'relative',
                      height: TIME_GRID_HEIGHT_PX,
                      minHeight: TIME_GRID_HEIGHT_PX,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderLeft: 'none',
                      '&:first-of-type': { borderLeft: '1px solid', borderColor: 'divider' }
                    }}
                  >
                    {/* Маркер дедлайнов в правом верхнем углу — один маркер для всех дедлайнов дня */}
                    {dayDeadlineSlots.length > 0 && (
                      <Box
                        sx={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          zIndex: 100
                        }}
                      >
                        <DeadlineMarker
                          deadlines={dayDeadlineSlots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant }))}
                          onClick={() => setViewingDeadlines(dayDeadlineSlots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant })))}
                        />
                      </Box>
                    )}
                    {eventLayouts.map(({ event, columnIndex, totalColumns, topPercent, heightPercent }, index) => {
                      const topPx = (topPercent / 100) * TIME_GRID_HEIGHT_PX;
                      const heightPx = Math.max(Math.round(PX_PER_HOUR * 0.5), (heightPercent / 100) * TIME_GRID_HEIGHT_PX - 2);
                      const leftPct = (columnIndex / totalColumns) * 100;
                      const widthDeduction = widthDeductionFor(totalColumns);
                      return (
                        <Box
                          key={event.id}
                          sx={{
                            position: 'absolute',
                            left: totalColumns === 1 ? 2 : `calc(2px + ${leftPct}% + ${columnIndex * gap}px)`,
                            width: totalColumns === 1 ? 'calc(100% - 4px)' : `calc(${100 / totalColumns}% - ${widthDeduction}px)`,
                            top: topPx,
                            height: heightPx,
                            minWidth: 0,
                            zIndex: index + 2,
                            overflow: 'hidden',
                            display: 'flex',
                            flexDirection: 'column',
                            boxSizing: 'border-box',
                            p: 0
                          }}
                        >
                          <EventCard event={event} onAttendanceChange={updateAttendance} onEdit={handleOpenEdit} onDelete={deleteEvent} onReschedule={handleOpenReschedule} compact fillHeight narrow={totalColumns > 1} />
                        </Box>
                      );
                    })}
                  </Box>
                );
              })}
            </Box>
            </Box>
          </Box>
        )}

        {mode === 'month' && (
          <Box>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, 1fr)',
                gap: 0.5,
                mb: 1
              }}
            >
              {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label) => (
                <Typography key={label} variant="caption" fontWeight={600} color="text.secondary" sx={{ py: 0.5, textAlign: 'center' }}>
                  {label}
          </Typography>
              ))}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
              {monthGrid.flat().map((d) => {
                const key = d.format('YYYY-MM-DD');
                const dayEvents = eventsByDay.get(key) ?? [];
                const dayDeadlines = deadlinesByDay.get(key) ?? [];
                const isCurrentMonth = d.month() === currentDate.month();
                const isToday = d.isSame(today, 'day');
                return (
                  <Box
                    key={key}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      p: 1,
                      minHeight: 80,
                      bgcolor: !isCurrentMonth ? 'action.hover' : 'background.paper'
                    }}
                  >
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.5 }}>
                      <Typography
                        variant="body2"
                        fontWeight={isToday ? 700 : 400}
                        color={!isCurrentMonth ? 'text.disabled' : isToday ? 'primary.main' : 'text.primary'}
                      >
                        {d.format('D')}
                      </Typography>
                      {/* Маркер дедлайнов рядом с числом дня — один маркер для всех дедлайнов */}
                      {(() => {
                        const dayKey = d.format('YYYY-MM-DD');
                        const slots = deadlineSlotsByDay.get(dayKey) ?? [];
                        if (slots.length === 0) return null;
                        return (
                          <DeadlineMarker
                            deadlines={slots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant }))}
                            onClick={() => setViewingDeadlines(slots.map((slot) => ({ deadline: slot.deadline, variant: slot.variant })))}
                          />
                        );
                      })()}
                    </Stack>
                    {dayEvents.map((e) => (
                      <EventCard key={e.id} event={e} onAttendanceChange={updateAttendance} onEdit={handleOpenEdit} monthOnly />
                    ))}
            </Box>
                );
              })}
            </Box>
          </Box>
        )}
      </Paper>

      <Dialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3, minHeight: 420 } }}>
        <DialogTitle sx={{ fontWeight: 600, pb: 0, pt: 2.5, px: 3 }}>Новое занятие</DialogTitle>
        <DialogContent sx={{ pt: 0, pb: 2, px: 3, overflow: 'auto', mt: 0 }}>
          <Box sx={{ pt: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Название"
            value={newEvent.title}
            onChange={(e) => setNewEvent((prev) => ({ ...prev, title: e.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            select
            label="Тип занятия"
            value={newEvent.type}
            onChange={(e) => setNewEvent((prev) => ({ ...prev, type: e.target.value as EventType }))}
            fullWidth
          >
            <MenuItem value="LECTURE">Лекция</MenuItem>
            <MenuItem value="LAB">Лаба</MenuItem>
            <MenuItem value="COURSE">Курс</MenuItem>
            <MenuItem value="TUTORING">Репетиторство</MenuItem>
            <MenuItem value="PERSONAL">Личное дело/дедлайн</MenuItem>
            <MenuItem value="MAFIA">Мафия</MenuItem>
            <MenuItem value="SPORT">Спорт</MenuItem>
          </TextField>
          {newEvent.type === 'TUTORING' && (
            <TextField
              select
              label="Ученик"
              value={newEvent.linkedStudentId ?? ''}
              onChange={(e) => setNewEvent((prev) => ({ ...prev, linkedStudentId: e.target.value || undefined }))}
              helperText="Обязательно выберите ученика — занятие появится в его карточке"
              fullWidth
            >
              <MenuItem value="">— не выбран —</MenuItem>
              {students.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            select
            label="Когда"
            value={newEvent.recurrenceType}
            onChange={(e) => setNewEvent((prev) => ({ ...prev, recurrenceType: e.target.value as RecurrenceType }))}
            fullWidth
          >
            <MenuItem value="ONCE">Один раз (конкретная дата)</MenuItem>
            <MenuItem value="WEEKLY">Каждую неделю (день недели)</MenuItem>
          </TextField>
          {newEvent.recurrenceType === 'WEEKLY' && (
            <TextField
              select
              label="День недели"
              value={newEvent.dayOfWeek}
              onChange={(e) => setNewEvent((prev) => ({ ...prev, dayOfWeek: Number(e.target.value) }))}
              fullWidth
            >
              {WEEKDAY_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {newEvent.recurrenceType === 'ONCE' && (
            <TextField
              type="date"
              label="Дата"
              InputLabelProps={{ shrink: true }}
              value={newEvent.date}
              onChange={(e) => setNewEvent((prev) => ({ ...prev, date: e.target.value }))}
              fullWidth
            />
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              type="time"
              label="Начало"
              InputLabelProps={{ shrink: true }}
              value={newEvent.startTime}
              onChange={(e) => setNewEvent((prev) => ({ ...prev, startTime: e.target.value }))}
              fullWidth
            />
            <TextField
              type="time"
              label="Конец"
              InputLabelProps={{ shrink: true }}
              value={newEvent.endTime}
              onChange={(e) => setNewEvent((prev) => ({ ...prev, endTime: e.target.value }))}
              fullWidth
            />
          </Stack>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIsDialogOpen(false)}>Отмена</Button>
          <Button type="button" onClick={handleCreateEvent} variant="contained" sx={{ borderRadius: 2 }}>
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!editingEvent} onClose={() => setEditingEvent(null)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3, minHeight: 420 } }}>
        <DialogTitle sx={{ fontWeight: 600, pb: 0, pt: 2.5, px: 3 }}>Редактировать занятие</DialogTitle>
        <DialogContent sx={{ pt: 0, pb: 2, px: 3, overflow: 'auto', mt: 0 }}>
          <Box sx={{ pt: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Название"
            value={editForm.title}
            onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            select
            label="Тип занятия"
            value={editForm.type}
            onChange={(e) => setEditForm((prev) => ({ ...prev, type: e.target.value as EventType }))}
            fullWidth
          >
            <MenuItem value="LECTURE">Лекция</MenuItem>
            <MenuItem value="LAB">Лаба</MenuItem>
            <MenuItem value="COURSE">Курс</MenuItem>
            <MenuItem value="TUTORING">Репетиторство</MenuItem>
            <MenuItem value="PERSONAL">Личное дело/дедлайн</MenuItem>
            <MenuItem value="MAFIA">Мафия</MenuItem>
            <MenuItem value="SPORT">Спорт</MenuItem>
          </TextField>
          <TextField
            select
            label="Когда"
            value={editForm.recurrenceType}
            onChange={(e) => setEditForm((prev) => ({ ...prev, recurrenceType: e.target.value as RecurrenceType }))}
            fullWidth
          >
            <MenuItem value="ONCE">Один раз (конкретная дата)</MenuItem>
            <MenuItem value="WEEKLY">Каждую неделю (день недели)</MenuItem>
          </TextField>
          {editForm.recurrenceType === 'WEEKLY' && (
            <TextField
              select
              label="День недели"
              value={editForm.dayOfWeek}
              onChange={(e) => setEditForm((prev) => ({ ...prev, dayOfWeek: Number(e.target.value) }))}
              fullWidth
            >
              {WEEKDAY_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {editForm.recurrenceType === 'ONCE' && (
            <TextField
              type="date"
              label="Дата"
              InputLabelProps={{ shrink: true }}
              value={editForm.date}
              onChange={(e) => setEditForm((prev) => ({ ...prev, date: e.target.value }))}
              fullWidth
            />
          )}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              type="time"
              label="Начало"
              InputLabelProps={{ shrink: true }}
              value={editForm.startTime}
              onChange={(e) => setEditForm((prev) => ({ ...prev, startTime: e.target.value }))}
              fullWidth
            />
            <TextField
              type="time"
              label="Конец"
              InputLabelProps={{ shrink: true }}
              value={editForm.endTime}
              onChange={(e) => setEditForm((prev) => ({ ...prev, endTime: e.target.value }))}
              fullWidth
            />
          </Stack>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEditingEvent(null)}>Отмена</Button>
          <Button onClick={handleSaveEdit} variant="contained" sx={{ borderRadius: 2 }}>
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={!!rescheduleEvent}
        onClose={() => setRescheduleEvent(null)}
        fullWidth
        maxWidth="sm"
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 600 }}>Перенести занятие</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {rescheduleEvent && (
            <Typography variant="body2" color="text.secondary">
              На старом месте появится пометка «Перенесено», на выбранную дату автоматически создаётся одноразовое занятие.
            </Typography>
          )}
          <TextField
            type="date"
            label="Новая дата"
            InputLabelProps={{ shrink: true }}
            value={rescheduleForm.date}
            onChange={(e) => setRescheduleForm((prev) => ({ ...prev, date: e.target.value }))}
            fullWidth
          />
          <Stack direction="row" spacing={2}>
            <TextField
              type="time"
              label="Начало"
              InputLabelProps={{ shrink: true }}
              value={rescheduleForm.startTime}
              onChange={(e) => setRescheduleForm((prev) => ({ ...prev, startTime: e.target.value }))}
              fullWidth
            />
            <TextField
              type="time"
              label="Конец"
              InputLabelProps={{ shrink: true }}
              value={rescheduleForm.endTime}
              onChange={(e) => setRescheduleForm((prev) => ({ ...prev, endTime: e.target.value }))}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRescheduleEvent(null)}>Отмена</Button>
          <Button onClick={handleRescheduleSave} variant="contained" sx={{ borderRadius: 2 }}>
            Перенести
          </Button>
        </DialogActions>
      </Dialog>

      {/* Просмотр списка дедлайнов с названием и временем сдачи */}
      <Dialog open={!!viewingDeadlines} onClose={() => setViewingDeadlines(null)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
        {viewingDeadlines && viewingDeadlines.length > 0 && (
          <>
            <DialogTitle sx={{ fontWeight: 600 }}>
              {viewingDeadlines.length === 1 ? 'Дедлайн' : `Дедлайны (${viewingDeadlines.length})`}
            </DialogTitle>
            <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {viewingDeadlines
                .sort((a, b) => dayjs(a.deadline.dueAt).valueOf() - dayjs(b.deadline.dueAt).valueOf())
                .map((item, index) => {
                  const deadline = item.deadline;
                  const due = dayjs(deadline.dueAt);
                  const isApproaching = item.variant === 'approaching';
                  const color = isApproaching ? APPROACHING_COLOR : DEADLINE_COLOR;
                  
                  return (
                    <Box
                      key={deadline.id}
                      sx={{
                        p: 2,
                        borderRadius: 2,
                        border: `1px solid ${color}40`,
                        bgcolor: isApproaching ? APPROACHING_BG : DEADLINE_BG,
                        ...(index < viewingDeadlines.length - 1 && { mb: 1 })
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                        <AssignmentLateIcon sx={{ color, fontSize: 20 }} />
                        <Typography variant="subtitle1" fontWeight={600} sx={{ color, flex: 1 }}>
                          {deadline.title}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" sx={{ color, mb: 1 }}>
                        {isApproaching ? 'Приближается: ' : ''}Сдать до: {due.format('D MMMM YYYY HH:mm')}
                      </Typography>
                      {deadline.subject && (
                        <Typography variant="body2" sx={{ color, opacity: 0.8, mb: 1 }}>
                          Предмет: {deadline.subject}
                        </Typography>
                      )}
                      {deadline.description && (
                        <Typography variant="body2" sx={{ color, opacity: 0.9, whiteSpace: 'pre-wrap', mb: 1 }}>
                          {deadline.description}
                        </Typography>
                      )}
                      {(() => {
                        const tasks: DeadlineTask[] = deadline.tasks ?? [];
                        if (tasks.length === 0) return null;
                        const doneCount = tasks.filter((t) => t.done).length;
                        const total = tasks.length;
                        const percent = Math.round((doneCount / total) * 100);
                        return (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" sx={{ color, fontWeight: 600 }}>
                              Подзадачи: {doneCount}/{total} ({percent}%)
                            </Typography>
                          </Box>
                        );
                      })()}
                    </Box>
                  );
                })}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setViewingDeadlines(null)}>Закрыть</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

