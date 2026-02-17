import React, { useState, useEffect, useMemo } from 'react';
import { Box, Grid, Paper, Typography, Chip, List, ListItem, ListItemText, TextField, Button, IconButton, Stack } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
dayjs.extend(isoWeek);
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

const NOTES_STORAGE_KEY = 'dashboard-notes';

type ExpandedEvent = Pick<ScheduleEvent, 'id' | 'title' | 'type' | 'start' | 'end' | 'color' | 'attendance'>;

/** Разворачивает события на диапазон недели: WEEKLY — по дням недели, ONCE — если попадает в диапазон */
function expandEventsForRange(events: ScheduleEvent[], rangeStart: dayjs.Dayjs, rangeEnd: dayjs.Dayjs): ExpandedEvent[] {
  const result: ExpandedEvent[] = [];
  for (const e of events) {
    const recurrence = e.recurrenceType ?? 'ONCE';
    const dayOfWeek = e.dayOfWeek ?? 1;
    const cancelled = new Set(e.cancelledOccurrences ?? []);
    if (recurrence === 'WEEKLY') {
      const eventStartDate = dayjs(e.start).startOf('day');
      const effectiveStart = rangeStart.isBefore(eventStartDate) ? eventStartDate : rangeStart.startOf('day');
      let d = effectiveStart.startOf('day');
      while (d.isBefore(rangeEnd) || d.isSame(rangeEnd, 'day')) {
        const dateKey = d.format('YYYY-MM-DD');
        if (d.isoWeekday() === dayOfWeek && !cancelled.has(dateKey)) {
          const start = d.hour(dayjs(e.start).hour()).minute(dayjs(e.start).minute()).second(0, 0);
          const end = d.hour(dayjs(e.end).hour()).minute(dayjs(e.end).minute()).second(0, 0);
          const attendance = (e.attendanceOverrides?.[dateKey] ?? e.attendance ?? 'UNKNOWN') as 'PRESENT' | 'ABSENT' | 'UNKNOWN';
          result.push({
            id: `${e.id}_${dateKey}`,
            title: e.title,
            type: e.type,
            start: start.toISOString(),
            end: end.toISOString(),
            color: e.color,
            attendance
          });
        }
        d = d.add(1, 'day');
      }
    } else {
      const d = dayjs(e.start);
      if ((d.isAfter(rangeStart) || d.isSame(rangeStart, 'day')) && (d.isBefore(rangeEnd) || d.isSame(rangeEnd, 'day'))) {
        result.push({
          id: e.id,
          title: e.title,
          type: e.type,
          start: e.start,
          end: e.end,
          color: e.color,
          attendance: (e.attendance ?? 'UNKNOWN') as 'PRESENT' | 'ABSENT' | 'UNKNOWN'
        });
      }
    }
  }
  return result;
}

export const DashboardPage: React.FC = () => {
  const { events: mockEvents } = useEvents();
  const { students } = useStudents();
  const { deadlines } = useDeadlines();
  const { sessions } = useSports();
  const now = dayjs();
  const weekStart = now.startOf('isoWeek');
  const weekEnd = weekStart.add(6, 'day');

  const expandedWeekEvents = useMemo(
    () => expandEventsForRange(mockEvents, weekStart, weekEnd),
    [mockEvents, weekStart, weekEnd]
  );

  const [notes, setNotes] = useState<{ id: string; text: string }[]>(() => {
    try {
      const saved = localStorage.getItem(NOTES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [newNoteText, setNewNoteText] = useState('');

  useEffect(() => {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  }, [notes]);

  const handleAddNote = () => {
    if (!newNoteText.trim()) return;
    setNotes((prev) => [...prev, { id: String(Date.now()), text: newNoteText.trim() }]);
    setNewNoteText('');
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const sportHoursAttended = sessions
    .filter((s) => s.attended)
    .length * 2;

  const upcomingDeadlines = deadlines
    .filter((d) => dayjs(d.dueAt).isAfter(now))
    .sort((a, b) => dayjs(a.dueAt).diff(dayjs(b.dueAt)))
    .slice(0, 5);

  const todayEvents = expandedWeekEvents.filter((e) => dayjs(e.start).isSame(now, 'day'));
  const tomorrowEvents = expandedWeekEvents.filter((e) => dayjs(e.start).isSame(now.add(1, 'day'), 'day'));

  const formatHoursMinutes = (decimalHours: number) => {
    const h = Math.floor(decimalHours);
    const m = Math.round((decimalHours - h) * 60);
    if (m === 0) return `${h} ч`;
    return `${h} ч ${m} мин`;
  };

  const loadingData = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((label, index) => {
    const dayDate = weekStart.add(index, 'day');
    const eventsForDay = expandedWeekEvents.filter((e) =>
      dayjs(e.start).isSame(dayDate, 'day')
    );
    const rawHours = eventsForDay.reduce((sum, e) => {
      const diff = dayjs(e.end).diff(dayjs(e.start), 'hour', true);
      return sum + diff;
    }, 0);
    const hours = Math.round(rawHours * 100) / 100;
    return { day: label, hours };
  });

  const presentCount = expandedWeekEvents.filter((e) => e.attendance === 'PRESENT').length;
  const absentCount = expandedWeekEvents.filter((e) => e.attendance === 'ABSENT').length;
  const attendancePercent =
    presentCount + absentCount === 0
      ? 0
      : Math.round((presentCount / (presentCount + absentCount)) * 100);

  const tutoringLessonsCount = students.reduce(
    (sum, s) => sum + s.lessons.length,
    0
  );

  const weekEvents = expandedWeekEvents;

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
        Дашборд
      </Typography>
      <Typography variant="subtitle1" gutterBottom color="text.secondary">
        Добро пожаловать в систему управления расписанием
      </Typography>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          mt: 1
        }}
      >
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 160,
            background: cardStyles[0].bg,
            boxShadow: cardStyles[0].shadow,
            borderRadius: 3
          }}
        >
          <Typography variant="subtitle2" sx={{ color: cardStyles[0].color, fontWeight: 600 }}>
            Посещаемость
          </Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[0].color, fontWeight: 700 }}>
            {weekEvents.length > 0 ? `${presentCount}/${weekEvents.length}` : '0/0'}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[0].color, opacity: 0.9 }}>
            занятий на этой неделе
          </Typography>
        </Paper>
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 160,
            background: cardStyles[1].bg,
            boxShadow: cardStyles[1].shadow,
            borderRadius: 3
          }}
        >
          <Typography variant="subtitle2" sx={{ color: cardStyles[1].color, fontWeight: 600 }}>
            Проведено уроков
          </Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[1].color, fontWeight: 700 }}>
            {tutoringLessonsCount}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[1].color, opacity: 0.9 }}>
            за всё время
          </Typography>
        </Paper>
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 160,
            background: cardStyles[2].bg,
            boxShadow: cardStyles[2].shadow,
            borderRadius: 3
          }}
        >
          <Typography variant="subtitle2" sx={{ color: cardStyles[2].color, fontWeight: 600 }}>
            Дедлайны
          </Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[2].color, fontWeight: 700 }}>
            {upcomingDeadlines.length}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[2].color, opacity: 0.9 }}>
            активных задач
          </Typography>
        </Paper>
        <Paper
          sx={{
            p: 2,
            flex: 1,
            minWidth: 160,
            background: cardStyles[3].bg,
            boxShadow: cardStyles[3].shadow,
            borderRadius: 3
          }}
        >
          <Typography variant="subtitle2" sx={{ color: cardStyles[3].color, fontWeight: 600 }}>
            Занятия сегодня
          </Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[3].color, fontWeight: 700 }}>
            {todayEvents.length}
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[3].color, opacity: 0.9 }}>
            запланировано
          </Typography>
        </Paper>
        <Paper
          component={Link}
          to="/sports"
          sx={{
            p: 2,
            flex: 1,
            minWidth: 160,
            textDecoration: 'none',
            color: 'inherit',
            display: 'block',
            background: cardStyles[4].bg,
            boxShadow: cardStyles[4].shadow,
            borderRadius: 3
          }}
        >
          <Typography variant="subtitle2" sx={{ color: cardStyles[4].color, fontWeight: 600 }}>
            Часы спорта
          </Typography>
          <Typography variant="h4" sx={{ mt: 1, color: cardStyles[4].color, fontWeight: 700 }}>
            {sportHoursAttended} / 30
          </Typography>
          <Typography variant="body2" sx={{ color: cardStyles[4].color, opacity: 0.9 }}>
            из 30 часов в месяц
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
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom sx={{ flexShrink: 0 }}>
              Загрузка по дням недели
            </Typography>
            <Box sx={{ flex: 1, minHeight: 0, width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={loadingData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366F1" stopOpacity={1} />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity={1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                <XAxis dataKey="day" tick={{ fill: '#475569', fontWeight: 600 }} />
                <YAxis tick={{ fill: '#475569' }} tickFormatter={(v) => `${v} ч`} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                  }}
                  formatter={(value: number) => [
                    typeof value === 'number' ? formatHoursMinutes(value) : value,
                    'Загрузка'
                  ]}
                />
                <Bar dataKey="hours" fill="url(#barGradient)" radius={[8, 8, 0, 0]} />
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
              boxShadow: '0 4px 20px rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.2)'
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
              Ближайшие дедлайны
            </Typography>
            <List dense sx={{ flexGrow: 1, overflow: 'auto' }}>
              {upcomingDeadlines.map((d) => (
                <ListItem
                  key={d.id}
                  sx={{
                    borderRadius: 2,
                    mb: 1,
                    bgcolor: 'action.hover',
                    '&:hover': { bgcolor: 'action.selected' }
                  }}
                >
                  <ListItemText
                    primary={d.title}
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={`${d.subject} • до ${dayjs(d.dueAt).format('DD.MM HH:mm')}`}
                    secondaryTypographyProps={{ color: 'text.secondary' }}
                  />
                  <Chip
                    label={
                      d.priority === 'HIGH'
                        ? 'Высокий'
                        : d.priority === 'MEDIUM'
                        ? 'Средний'
                        : 'Низкий'
                    }
                    size="small"
                    sx={{
                      fontWeight: 600,
                      bgcolor: d.priority === 'HIGH' ? '#EF4444' : d.priority === 'MEDIUM' ? '#F59E0B' : '#22C55E',
                      color: '#fff',
                      border: 'none'
                    }}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              p: 2,
              height: 260,
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.12)',
              border: '1px solid rgba(99, 102, 241, 0.15)'
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
              Занятия сегодня и завтра
            </Typography>
            <List dense sx={{ maxHeight: 210, overflow: 'auto' }}>
              {[...todayEvents, ...tomorrowEvents].map((e) => (
                <ListItem
                  key={e.id}
                  sx={{
                    borderRadius: 2,
                    mb: 1,
                    bgcolor: `${e.color ?? '#6366F1'}15`,
                    borderLeft: `4px solid ${e.color ?? '#6366F1'}`,
                    '&:hover': { bgcolor: `${e.color ?? '#6366F1'}25` }
                  }}
                >
                  <ListItemText
                    primary={e.title}
                    primaryTypographyProps={{ fontWeight: 600 }}
                    secondary={`${typeLabels[e.type]} • ${dayjs(e.start).format('DD.MM HH:mm')}–${dayjs(e.end).format('HH:mm')}`}
                    secondaryTypographyProps={{ color: 'text.secondary' }}
                  />
                  {e.attendance === 'PRESENT' && (
                    <Box component="span" sx={{ color: '#22C55E', display: 'flex', alignItems: 'center' }}>
                      ✓
                    </Box>
                  )}
                  <Chip
                    label={typeLabels[e.type]}
                    size="small"
                    sx={{
                      ml: 0.5,
                      backgroundColor: e.color ?? '#6366F1',
                      color: '#fff',
                      fontWeight: 600
                    }}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            sx={{
              p: 2,
              height: 260,
              borderRadius: 3,
              boxShadow: '0 4px 20px rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.2)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <Typography variant="subtitle1" fontWeight={600} color="text.primary" gutterBottom>
              Быстрые заметки
            </Typography>
            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
              <TextField
                placeholder="Введите заметку..."
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
                size="small"
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
              <Button
                variant="contained"
                onClick={handleAddNote}
                sx={{ borderRadius: 2, flexShrink: 0 }}
              >
                Сохранить
              </Button>
            </Stack>
            <List dense sx={{ flex: 1, overflow: 'auto', maxHeight: 160 }}>
              {notes.map((note) => (
                <ListItem
                  key={note.id}
                  sx={{
                    borderRadius: 2,
                    mb: 0.5,
                    bgcolor: 'action.hover',
                    '&:hover': { bgcolor: 'action.selected' }
                  }}
                >
                  <ListItemText
                    primary={note.text}
                    primaryTypographyProps={{ variant: 'body2' }}
                  />
                  <IconButton size="small" onClick={() => handleDeleteNote(note.id)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};


