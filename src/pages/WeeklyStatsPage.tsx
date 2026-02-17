import React, { useMemo, useState } from 'react';
import {
  Box,
  Grid,
  Paper,
  Typography,
  Chip,
  List,
  ListItem,
  ListItemText,
  IconButton
} from '@mui/material';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import isoWeek from 'dayjs/plugin/isoWeek';
dayjs.extend(isoWeek);
dayjs.locale('ru');
import { useStudents } from '../context/StudentsContext';
import { useDeadlines } from '../context/DeadlinesContext';
import { useEvents } from '../context/EventsContext';
import { useSports } from '../context/SportsContext';
import { EventType, ScheduleEvent } from '../types';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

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

type ExpandedOccurrence = { start: string; end: string; attendance?: 'PRESENT' | 'ABSENT' | 'UNKNOWN' };

/** Разворачивает события на выбранную неделю: WEEKLY — по дням недели, ONCE — если попадает в неделю */
function expandEventsForWeek(events: ScheduleEvent[], rangeStart: dayjs.Dayjs, rangeEnd: dayjs.Dayjs): ExpandedOccurrence[] {
  const result: ExpandedOccurrence[] = [];
  for (const e of events) {
    const recurrence = e.recurrenceType ?? 'ONCE';
    const dayOfWeek = e.dayOfWeek ?? 1;
    const cancelled = new Set(e.cancelledOccurrences ?? []);
    if (recurrence === 'WEEKLY') {
      const eventStartDate = dayjs(e.start).startOf('day');
      const effectiveStart = rangeStart.isBefore(eventStartDate) ? eventStartDate : rangeStart.startOf('day');
      const effectiveEnd = rangeEnd.endOf('day');
      let d = effectiveStart.startOf('day');
      while (d.isBefore(effectiveEnd) || d.isSame(effectiveEnd, 'day')) {
        const dateKey = d.format('YYYY-MM-DD');
        if (d.isoWeekday() === dayOfWeek && !cancelled.has(dateKey)) {
          const start = d.hour(dayjs(e.start).hour()).minute(dayjs(e.start).minute()).second(0, 0);
          const end = d.hour(dayjs(e.end).hour()).minute(dayjs(e.end).minute()).second(0, 0);
          const attendance = e.attendanceOverrides?.[dateKey] ?? e.attendance ?? 'UNKNOWN';
          result.push({ start: start.toISOString(), end: end.toISOString(), attendance });
        }
        d = d.add(1, 'day');
      }
    } else {
      const d = dayjs(e.start);
      if ((d.isAfter(rangeStart) || d.isSame(rangeStart, 'day')) && (d.isBefore(rangeEnd) || d.isSame(rangeEnd, 'day'))) {
        result.push({ start: e.start, end: e.end, attendance: e.attendance ?? 'UNKNOWN' });
      }
    }
  }
  return result;
}

export const WeeklyStatsPage: React.FC = () => {
  const { events } = useEvents();
  const { students } = useStudents();
  const { deadlines } = useDeadlines();
  const { sessions } = useSports();

  const [weekStart, setWeekStart] = useState(() => dayjs().startOf('isoWeek'));

  const weekEnd = weekStart.add(6, 'day').endOf('day');

  const expandedWeekEvents = useMemo(() => expandEventsForWeek(events, weekStart, weekEnd), [events, weekStart, weekEnd]);

  const weekEvents = expandedWeekEvents;

  const presentCount = weekEvents.filter((e) => e.attendance === 'PRESENT').length;
  const absentCount = weekEvents.filter((e) => e.attendance === 'ABSENT').length;
  const attendancePercent =
    presentCount + absentCount === 0 ? 0 : Math.round((presentCount / (presentCount + absentCount)) * 100);

  const weekLessons = useMemo(() => {
    let count = 0;
    students.forEach((s) => {
      s.lessons.forEach((l) => {
        const d = dayjs(l.date);
        if ((d.isAfter(weekStart) || d.isSame(weekStart, 'day')) && (d.isBefore(weekEnd) || d.isSame(weekEnd, 'day'))) {
          count++;
        }
      });
    });
    return count;
  }, [students, weekStart, weekEnd]);

  const weekLessonsDone = useMemo(() => {
    let count = 0;
    students.forEach((s) => {
      s.lessons.forEach((l) => {
        if (l.status !== 'DONE') return;
        const d = dayjs(l.date);
        if ((d.isAfter(weekStart) || d.isSame(weekStart, 'day')) && (d.isBefore(weekEnd) || d.isSame(weekEnd, 'day'))) {
          count++;
        }
      });
    });
    return count;
  }, [students, weekStart, weekEnd]);

  const weekDeadlines = useMemo(() => {
    return deadlines.filter((d) => {
      const due = dayjs(d.dueAt);
      return (due.isAfter(weekStart) || due.isSame(weekStart, 'day')) && (due.isBefore(weekEnd) || due.isSame(weekEnd, 'day'));
    });
  }, [deadlines, weekStart, weekEnd]);

  const weekSportHours = useMemo(() => {
    const attendedInWeek = sessions.filter((s) => {
      const d = dayjs(s.date);
      return (d.isAfter(weekStart) || d.isSame(weekStart, 'day')) && (d.isBefore(weekEnd) || d.isSame(weekEnd, 'day')) && s.attended;
    });
    return attendedInWeek.length * 2;
  }, [sessions, weekStart, weekEnd]);

  const formatHoursMinutes = (decimalHours: number) => {
    const h = Math.floor(decimalHours);
    const m = Math.round((decimalHours - h) * 60);
    if (m === 0) return `${h} ч`;
    return `${h} ч ${m} мин`;
  };

  const loadingData = useMemo(() => {
    return ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label, index) => {
      const dayDate = weekStart.add(index, 'day');
      const eventsForDay = weekEvents.filter((e) => dayjs(e.start).isSame(dayDate, 'day'));
      const rawHours = eventsForDay.reduce((sum, e) => {
        const diff = dayjs(e.end).diff(dayjs(e.start), 'hour', true);
        return sum + diff;
      }, 0);
      const hours = Math.round(rawHours * 100) / 100;
      return { day: label, hours };
    });
  }, [weekStart, weekEvents]);

  const prevWeekStart = weekStart.subtract(1, 'week');
  const prevWeekEnd = prevWeekStart.add(6, 'day');
  const prevWeekExpanded = useMemo(() => expandEventsForWeek(events, prevWeekStart, prevWeekEnd), [events, prevWeekStart, prevWeekEnd]);
  const prevWeekHours = useMemo(() => {
    return prevWeekExpanded.reduce((sum, e) => {
      const diff = dayjs(e.end).diff(dayjs(e.start), 'hour', true);
      return sum + diff;
    }, 0);
  }, [prevWeekExpanded]);
  const currentWeekHours = useMemo(() => {
    return weekEvents.reduce((sum, e) => {
      const diff = dayjs(e.end).diff(dayjs(e.start), 'hour', true);
      return sum + diff;
    }, 0);
  }, [weekEvents]);
  const busiestDay = useMemo(() => {
    if (loadingData.every((d) => d.hours === 0)) return null;
    const max = loadingData.reduce((best, cur) => (cur.hours > best.hours ? cur : best), loadingData[0]);
    return max;
  }, [loadingData]);

  const cardStyles = [
    { bg: 'linear-gradient(135deg, #DBEAFE 0%, #BFDBFE 100%)', color: '#1D4ED8', shadow: '0 4px 14px rgba(59, 130, 246, 0.3)' },
    { bg: 'linear-gradient(135deg, #D1FAE5 0%, #A7F3D0 100%)', color: '#047857', shadow: '0 4px 14px rgba(34, 197, 94, 0.3)' },
    { bg: 'linear-gradient(135deg, #FFEDD5 0%, #FED7AA 100%)', color: '#C2410C', shadow: '0 4px 14px rgba(245, 158, 11, 0.3)' },
    { bg: 'linear-gradient(135deg, #EDE9FE 0%, #DDD6FE 100%)', color: '#6D28D9', shadow: '0 4px 14px rgba(139, 92, 246, 0.3)' },
    { bg: 'linear-gradient(135deg, #FCE7F3 0%, #FBCFE8 100%)', color: '#BE185D', shadow: '0 4px 14px rgba(236, 72, 153, 0.3)' }
  ];

  return (
    <Box>
      <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
        Статистика по неделям
      </Typography>
      <Typography variant="subtitle1" gutterBottom color="text.secondary">
        Листайте недели стрелками, как в календаре
      </Typography>

      <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
        <IconButton size="small" onClick={() => setWeekStart((prev) => prev.subtract(1, 'week'))}>
          <ChevronLeftIcon />
        </IconButton>
        <Typography variant="subtitle1" fontWeight={600}>
          {weekStart.format('D MMM')} – {weekEnd.format('D MMM YYYY')}
        </Typography>
        <IconButton size="small" onClick={() => setWeekStart((prev) => prev.add(1, 'week'))}>
          <ChevronRightIcon />
        </IconButton>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 2 }}>
        <Paper sx={{ p: 2, flex: 1, minWidth: 160, background: cardStyles[0].bg, boxShadow: cardStyles[0].shadow, borderRadius: 3 }}>
          <Typography variant="subtitle2" sx={{ color: cardStyles[0].color, fontWeight: 600 }}>Посещаемость</Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[0].color, fontWeight: 700 }}>
            {weekEvents.length > 0 ? `${presentCount}/${weekEvents.length}` : '0/0'}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[0].color, opacity: 0.9 }}>
            занятий на выбранной неделе {weekEvents.length > 0 && `(${attendancePercent}% посещено)`}
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 160, background: cardStyles[1].bg, boxShadow: cardStyles[1].shadow, borderRadius: 3 }}>
          <Typography variant="subtitle2" sx={{ color: cardStyles[1].color, fontWeight: 600 }}>Проведено уроков</Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[1].color, fontWeight: 700 }}>
            {weekLessonsDone}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[1].color, opacity: 0.9 }}>
            из {weekLessons} запланированных на неделю
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 160, background: cardStyles[2].bg, boxShadow: cardStyles[2].shadow, borderRadius: 3 }}>
          <Typography variant="subtitle2" sx={{ color: cardStyles[2].color, fontWeight: 600 }}>Дедлайны</Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[2].color, fontWeight: 700 }}>
            {weekDeadlines.length}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[2].color, opacity: 0.9 }}>
            срок которых на эту неделю
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 160, background: cardStyles[3].bg, boxShadow: cardStyles[3].shadow, borderRadius: 3 }}>
          <Typography variant="subtitle2" sx={{ color: cardStyles[3].color, fontWeight: 600 }}>Занятия</Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[3].color, fontWeight: 700 }}>
            {weekEvents.length}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[3].color, opacity: 0.9 }}>
            событий в расписании
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 160, background: cardStyles[4].bg, boxShadow: cardStyles[4].shadow, borderRadius: 3 }}>
          <Typography variant="subtitle2" sx={{ color: cardStyles[4].color, fontWeight: 600 }}>Часы спорта</Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[4].color, fontWeight: 700 }}>
            {weekSportHours.toFixed(1)}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[4].color, opacity: 0.9 }}>
            тренировок на неделе
          </Typography>
        </Paper>
      </Box>

      <Grid container spacing={3} sx={{ mt: 3 }}>
        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              p: 2,
              height: 320,
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.15)',
              border: '1px solid rgba(99, 102, 241, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
              Загрузка по дням недели
            </Typography>
            <Box sx={{ flex: 1, minHeight: 0, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={loadingData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weeklyBarGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366F1" stopOpacity={1} />
                      <stop offset="100%" stopColor="#8B5CF6" stopOpacity={1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="day" tick={{ fill: '#475569', fontWeight: 600 }} />
                  <YAxis tick={{ fill: '#475569' }} tickFormatter={(v) => `${v} ч`} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    formatter={(value: number) => [typeof value === 'number' ? formatHoursMinutes(value) : value, 'Загрузка']}
                  />
                  <Bar dataKey="hours" fill="url(#weeklyBarGradient)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              p: 2,
              height: 320,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(34, 197, 94, 0.12)',
              border: '1px solid rgba(34, 197, 94, 0.2)'
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <EmojiEventsIcon color="primary" /> Анализ продуктивности
            </Typography>
            <List dense sx={{ flexGrow: 1, overflow: 'auto' }}>
              <ListItem sx={{ alignItems: 'flex-start' }}>
                <ListItemText
                  primary="Часов в расписании"
                  primaryTypographyProps={{ fontWeight: 600 }}
                  secondary={formatHoursMinutes(currentWeekHours)}
                />
              </ListItem>
              {prevWeekHours > 0 && (
                <ListItem sx={{ alignItems: 'flex-start' }}>
                  <ListItemText
                    primary="Сравнение с прошлой неделей"
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        {currentWeekHours >= prevWeekHours ? (
                          <TrendingUpIcon sx={{ color: 'success.main', fontSize: 20 }} />
                        ) : (
                          <TrendingDownIcon sx={{ color: 'warning.main', fontSize: 20 }} />
                        )}
                        {currentWeekHours >= prevWeekHours
                          ? `+${formatHoursMinutes(currentWeekHours - prevWeekHours)} к прошлой`
                          : `${formatHoursMinutes(currentWeekHours - prevWeekHours)} к прошлой`}
                      </Box>
                    }
                  />
                </ListItem>
              )}
              {busiestDay && busiestDay.hours > 0 && (
                <ListItem sx={{ alignItems: 'flex-start' }}>
                  <ListItemText
                    primary="Самый загруженный день"
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={`${busiestDay.day}: ${formatHoursMinutes(busiestDay.hours)}`}
                  />
                </ListItem>
              )}
              {weekEvents.length > 0 && (
                <ListItem sx={{ alignItems: 'flex-start' }}>
                  <ListItemText
                    primary="Посещаемость"
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={
                      attendancePercent >= 80
                        ? `Отлично: ${attendancePercent}% занятий посещено`
                        : attendancePercent >= 50
                        ? `Неплохо: ${attendancePercent}%`
                        : `Есть куда расти: ${attendancePercent}%`
                    }
                  />
                </ListItem>
              )}
              {weekLessons > 0 && (
                <ListItem sx={{ alignItems: 'flex-start' }}>
                  <ListItemText
                    primary="Уроки репетиторства"
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={`Проведено ${weekLessonsDone} из ${weekLessons} (${weekLessons > 0 ? Math.round((weekLessonsDone / weekLessons) * 100) : 0}%)`}
                  />
                </ListItem>
              )}
              {weekEvents.length === 0 && weekLessons === 0 && weekSportHours === 0 && (
                <ListItem>
                  <ListItemText primary="На выбранной неделе нет данных" secondary="Выберите другую неделю" />
                </ListItem>
              )}
            </List>
          </Paper>
        </Grid>

        {weekDeadlines.length > 0 && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2, borderRadius: 3, boxShadow: '0 4px 20px rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
                Дедлайны на эту неделю
              </Typography>
              <List dense>
                {weekDeadlines.map((d) => (
                  <ListItem key={d.id} sx={{ borderRadius: 2, mb: 0.5, bgcolor: 'action.hover' }}>
                    <ListItemText
                      primary={d.title}
                      primaryTypographyProps={{ fontWeight: 600 }}
                      secondary={`${d.subject} • ${dayjs(d.dueAt).format('DD.MM HH:mm')} • ${d.status === 'DONE' ? 'Выполнено' : d.priority === 'HIGH' ? 'Высокий приоритет' : ''}`}
                    />
                    <Chip
                      label={d.priority === 'HIGH' ? 'Высокий' : d.priority === 'MEDIUM' ? 'Средний' : 'Низкий'}
                      size="small"
                      sx={{
                        fontWeight: 600,
                        bgcolor: d.priority === 'HIGH' ? '#EF4444' : d.priority === 'MEDIUM' ? '#F59E0B' : '#22C55E',
                        color: '#fff'
                      }}
                    />
                  </ListItem>
                ))}
              </List>
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};




