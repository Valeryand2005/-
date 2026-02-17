import React, { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  LinearProgress,
  Stack,
  TextField,
  Button,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import AddIcon from '@mui/icons-material/Add';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import dayjs from 'dayjs';
import { useSports } from '../context/SportsContext';
import { useEvents } from '../context/EventsContext';
import { SportSession } from '../types';
import {
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
  Legend,
  ComposedChart,
  Line
} from 'recharts';

const SPORT_HOURS_GOAL = 30;
const KCAL_PER_HOUR_ESTIMATE = 500;
const KBJU_GOALS = { calories: 2500, protein: 150, fat: 100, carbs: 300 };
/** Фактическая длительность тренировки (отображается) */
const ACTUAL_DURATION_HOURS = 1.5;
/** Часов засчитывается в цель за одну посещённую тренировку */
const CREDITED_HOURS_PER_SESSION = 2;

export const SportsPage: React.FC = () => {
  const { sessions, addSession, deleteSession, updateSession, kbjuEntries, addKBJU } = useSports();
  
  // Временное логирование для отладки
  React.useEffect(() => {
    console.log('SportsPage: sessions from API:', sessions.length, sessions);
  }, [sessions]);
  const { addEvent } = useEvents();
  const [isSessionDialogOpen, setIsSessionDialogOpen] = useState(false);
  const [isKBJUDialogOpen, setIsKBJUDialogOpen] = useState(false);
  const [newSession, setNewSession] = useState({
    title: '',
    date: dayjs().format('YYYY-MM-DD'),
    durationHours: ACTUAL_DURATION_HOURS,
    attended: null as boolean | null
  });
  const [newKBJU, setNewKBJU] = useState({
    date: dayjs().format('YYYY-MM-DD'),
    calories: 0,
    protein: 0,
    fat: 0,
    carbs: 0
  });

  const attendedSessions = useMemo(
    () => sessions.filter((s) => s.attended === true),
    [sessions]
  );

  const totalSportHours = useMemo(
    () => attendedSessions.length * CREDITED_HOURS_PER_SESSION,
    [attendedSessions]
  );

  const progressPercent = Math.min(
    100,
    Math.round((totalSportHours / SPORT_HOURS_GOAL) * 100)
  );

  const hoursLeft = Math.max(0, SPORT_HOURS_GOAL - totalSportHours);

  const totalWorkouts = attendedSessions.length;
  const caloriesBurned = Math.round(attendedSessions.length * ACTUAL_DURATION_HOURS * KCAL_PER_HOUR_ESTIMATE);
  const avgDurationMin = Math.round(ACTUAL_DURATION_HOURS * 60);

  const todayKBJU = useMemo(() => {
    const today = dayjs().startOf('day');
    const entries = kbjuEntries.filter((e) =>
      dayjs(e.date).startOf('day').isSame(today)
    );
    if (entries.length === 0)
      return { calories: 0, protein: 0, fat: 0, carbs: 0 };
    return {
      calories: entries.reduce((sum, e) => sum + e.calories, 0),
      protein: entries.reduce((sum, e) => sum + e.protein, 0),
      fat: entries.reduce((sum, e) => sum + e.fat, 0),
      carbs: entries.reduce((sum, e) => sum + e.carbs, 0)
    };
  }, [kbjuEntries]);

  const kbjuBars = [
    {
      label: 'Калории',
      actual: todayKBJU.calories,
      goal: KBJU_GOALS.calories,
      unit: 'ккал',
      color: '#EF4444'
    },
    {
      label: 'Белки',
      actual: todayKBJU.protein,
      goal: KBJU_GOALS.protein,
      unit: 'г',
      color: '#3B82F6'
    },
    {
      label: 'Жиры',
      actual: todayKBJU.fat,
      goal: KBJU_GOALS.fat,
      unit: 'г',
      color: '#F59E0B'
    },
    {
      label: 'Углеводы',
      actual: todayKBJU.carbs,
      goal: KBJU_GOALS.carbs,
      unit: 'г',
      color: '#22C55E'
    }
  ];

  const handleAddSession = async () => {
    if (!newSession.title.trim()) return;
    const sessionData = {
      title: newSession.title.trim(),
      date: dayjs(newSession.date).toISOString(),
      durationHours: newSession.durationHours,
      attended: newSession.attended ?? null
    };
    const created = await addSession(sessionData);
    const start = dayjs(created.date).hour(9).minute(0);
    const end = start.add(created.durationHours, 'hour');
    await addEvent({
      title: created.title,
      type: 'SPORT',
      start: start.toISOString(),
      end: end.toISOString(),
      color: '#15803D',
      linkedSportSessionId: created.id
    });
    setNewSession({
      title: '',
      date: dayjs().format('YYYY-MM-DD'),
      durationHours: ACTUAL_DURATION_HOURS,
      attended: null
    });
    setIsSessionDialogOpen(false);
  };

  const handleAddKBJU = () => {
    addKBJU({
      ...newKBJU,
      date: dayjs(newKBJU.date).toISOString()
    });
    setNewKBJU({
      date: dayjs().format('YYYY-MM-DD'),
      calories: 0,
      protein: 0,
      fat: 0,
      carbs: 0
    });
    setIsKBJUDialogOpen(false);
  };

  const sortedSessions = useMemo(() => {
    const byId = new Map(sessions.map((s) => [s.id, s]));
    const unique = Array.from(byId.values());
    return unique.sort((a, b) => {
      // Сначала не отмеченные (нейтральные), при выборе «Посетил»/«Не посетил» — в конец списка
      const orderA = a.attended == null ? 0 : 1;
      const orderB = b.attended == null ? 0 : 1;
      if (orderA !== orderB) return orderA - orderB;
      return dayjs(a.date).valueOf() - dayjs(b.date).valueOf();
    });
  }, [sessions]);

  const SESSIONS_PER_PAGE = 5;
  const [sessionsPage, setSessionsPage] = useState(0);
  const paginatedSessions = useMemo(() => {
    const start = sessionsPage * SESSIONS_PER_PAGE;
    return sortedSessions.slice(start, start + SESSIONS_PER_PAGE);
  }, [sortedSessions, sessionsPage]);
  const totalPages = Math.max(1, Math.ceil(sortedSessions.length / SESSIONS_PER_PAGE));
  useEffect(() => {
    setSessionsPage((p) => Math.min(p, Math.max(0, totalPages - 1)));
  }, [totalPages]);

  const weekKBJUChartData = useMemo(() => {
    const start = dayjs().subtract(6, 'day').startOf('day');
    const result: { day: string; label: string; калории: number; белки: number; жиры: number; углеводы: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = start.add(i, 'day');
      const dayEntries = kbjuEntries.filter((e) =>
        dayjs(e.date).startOf('day').isSame(d)
      );
      result.push({
        day: d.format('YYYY-MM-DD'),
        label: d.format('DD.MM'),
        калории: dayEntries.reduce((s, e) => s + e.calories, 0),
        белки: dayEntries.reduce((s, e) => s + e.protein, 0),
        жиры: dayEntries.reduce((s, e) => s + e.fat, 0),
        углеводы: dayEntries.reduce((s, e) => s + e.carbs, 0)
      });
    }
    return result.sort((a, b) => a.day.localeCompare(b.day));
  }, [kbjuEntries]);

  const weekAverages = useMemo(() => {
    const daysCount = 7;
    return {
      calories: Math.round(
        weekKBJUChartData.reduce((s, d) => s + d.калории, 0) / daysCount
      ),
      protein: Math.round(
        weekKBJUChartData.reduce((s, d) => s + d.белки, 0) / daysCount
      ),
      fat: Math.round(
        weekKBJUChartData.reduce((s, d) => s + d.жиры, 0) / daysCount
      ),
      carbs: Math.round(
        weekKBJUChartData.reduce((s, d) => s + d.углеводы, 0) / daysCount
      )
    };
  }, [weekKBJUChartData]);

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
          Спорт и здоровье
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Отслеживание физической активности и питания
        </Typography>
      </Box>

      {/* Monthly Goal Card - purple to blue gradient */}
      <Paper
        sx={{
          p: 3,
          mb: 3,
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #8B5CF6 0%, #3B82F6 100%)',
          borderRadius: 3
        }}
      >
        <Box sx={{ position: 'absolute', top: 16, right: 16, opacity: 0.3 }}>
          <FitnessCenterIcon sx={{ fontSize: 64, color: 'white' }} />
        </Box>
        <Typography variant="h6" fontWeight={700} color="white" gutterBottom>
          Цель на месяц
        </Typography>
        <Typography variant="h4" fontWeight={700} color="white" gutterBottom>
          {totalSportHours.toFixed(1)} из {SPORT_HOURS_GOAL} часов
        </Typography>
        <Box sx={{ mb: 1.5 }}>
          <LinearProgress
            variant="determinate"
            value={progressPercent}
            sx={{
              height: 12,
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.3)',
              '& .MuiLinearProgress-bar': {
                background: 'linear-gradient(90deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.7) 100%)',
                borderRadius: 2
              }
            }}
          />
          <Typography variant="caption" color="rgba(255,255,255,0.9)" sx={{ mt: 0.5, display: 'block' }}>
            {progressPercent}%
          </Typography>
        </Box>
        <Typography variant="body2" color="rgba(255,255,255,0.9)">
          Осталось {hoursLeft.toFixed(1)} часов до достижения цели
        </Typography>
      </Paper>

      {/* Three stat cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.5
            }}
          >
            <Box sx={{ color: '#3B82F6', mt: 0.5 }}>
              <AccessTimeIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Всего тренировок
              </Typography>
              <Typography variant="h4" fontWeight={700} color="text.primary">
                {totalWorkouts}
              </Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.5
            }}
          >
            <Box sx={{ color: '#F59E0B', mt: 0.5 }}>
              <LocalFireDepartmentIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Сожжено калорий
              </Typography>
              <Typography variant="h4" fontWeight={700} color="text.primary">
                {caloriesBurned}
              </Typography>
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Paper
            variant="outlined"
            sx={{
              p: 2,
              borderRadius: 3,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 1.5
            }}
          >
            <Box sx={{ color: '#22C55E', mt: 0.5 }}>
              <TrendingUpIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Средняя длительность
              </Typography>
              <Typography variant="h4" fontWeight={700} color="text.primary">
                {avgDurationMin} мин
              </Typography>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Bottom row: Sports | KBJU */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Paper
            variant="outlined"
            sx={{ p: 2, borderRadius: 3, minHeight: 280 }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" fontWeight={600} color="text.primary">
                Занятия спортом
              </Typography>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setIsSessionDialogOpen(true)}
                sx={{
                  borderRadius: 2,
                  textTransform: 'none',
                  fontWeight: 600,
                  bgcolor: '#3B82F6',
                  '&:hover': { bgcolor: '#2563EB' }
                }}
              >
                Добавить
              </Button>
            </Stack>
            <Box sx={{ minHeight: 180 }}>
              {sortedSessions.length === 0 ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ textAlign: 'center', py: 6 }}
                >
                  Занятий пока нет
                </Typography>
              ) : (
                <>
                  <Stack spacing={1}>
                    {paginatedSessions.map((s) => (
                      <SessionCard
                        key={s.id}
                        session={s}
                        onMarkAttended={() => updateSession(s.id, { attended: true })}
                        onMarkNotAttended={() => updateSession(s.id, { attended: false })}
                        onDelete={() => deleteSession(s.id)}
                      />
                    ))}
                  </Stack>
                  {totalPages > 1 && (
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 2 }}>
                      <Button
                        size="small"
                        disabled={sessionsPage === 0}
                        onClick={() => setSessionsPage((p) => Math.max(0, p - 1))}
                      >
                        Назад
                      </Button>
                      <Typography variant="body2" color="text.secondary">
                        {sessionsPage + 1} из {totalPages}
                      </Typography>
                      <Button
                        size="small"
                        disabled={sessionsPage >= totalPages - 1}
                        onClick={() => setSessionsPage((p) => Math.min(totalPages - 1, p + 1))}
                      >
                        Вперёд
                      </Button>
                    </Stack>
                  )}
                </>
              )}
            </Box>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper
            variant="outlined"
            sx={{ p: 2, borderRadius: 3, minHeight: 280 }}
          >
            <Typography variant="h6" fontWeight={600} color="text.primary" sx={{ mb: 2 }}>
              КБЖУ сегодня
            </Typography>
            <Stack spacing={2}>
              {kbjuBars.map((item) => (
                <Box key={item.label}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                    <Typography variant="body2" color="text.secondary">
                      {item.label}
                    </Typography>
                    <Typography variant="body2" fontWeight={600} color="text.primary">
                      {item.actual} / {item.goal} {item.unit}
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, (item.actual / item.goal) * 100)}
                    sx={{
                      height: 8,
                      borderRadius: 2,
                      bgcolor: 'action.hover',
                      '& .MuiLinearProgress-bar': {
                        bgcolor: item.color,
                        borderRadius: 2
                      }
                    }}
                  />
                </Box>
              ))}
            </Stack>
            <Button
              variant="text"
              startIcon={<AddIcon />}
              onClick={() => setIsKBJUDialogOpen(true)}
              sx={{ mt: 2, textTransform: 'none', color: '#3B82F6' }}
            >
              Добавить запись КБЖУ
            </Button>
          </Paper>
        </Grid>
      </Grid>

      {/* КБЖУ за неделю - график */}
      <Paper
        variant="outlined"
        sx={{ p: 2, borderRadius: 3, mt: 3 }}
      >
        <Typography variant="h6" fontWeight={600} color="text.primary" gutterBottom>
          КБЖУ за неделю
        </Typography>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid item xs={12} md={8}>
            <Box sx={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weekKBJUChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                  <RechartsTooltip
                    formatter={(value: number, name: string) => [
                      name?.toLowerCase().includes('калории') ? `${value} ккал` : `${value} г`,
                      name
                    ]}
                    labelFormatter={(label) => `День: ${label}`}
                  />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="калории"
                    name="Калории"
                    stroke="#EF4444"
                    strokeWidth={4}
                    dot={{ r: 5 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="белки"
                    name="Белки (г)"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="жиры"
                    name="Жиры (г)"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="углеводы"
                    name="Углеводы (г)"
                    stroke="#22C55E"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </Box>
          </Grid>
          <Grid item xs={12} md={4}>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Среднее за неделю (в день)
              </Typography>
              <Stack spacing={1}>
                <Typography variant="body2">
                  Калории: <strong>{weekAverages.calories} ккал</strong>
                </Typography>
                <Typography variant="body2">
                  Белки: <strong>{weekAverages.protein} г</strong>
                </Typography>
                <Typography variant="body2">
                  Жиры: <strong>{weekAverages.fat} г</strong>
                </Typography>
                <Typography variant="body2">
                  Углеводы: <strong>{weekAverages.carbs} г</strong>
                </Typography>
              </Stack>
            </Paper>
          </Grid>
        </Grid>
      </Paper>

      {/* Dialogs */}
      <Dialog open={isSessionDialogOpen} onClose={() => setIsSessionDialogOpen(false)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Новое занятие</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Название"
            placeholder="Тренажёрный зал, Плавание, Йога..."
            value={newSession.title}
            onChange={(e) => setNewSession((p) => ({ ...p, title: e.target.value }))}
            fullWidth
          />
          <TextField
            type="date"
            label="Дата"
            InputLabelProps={{ shrink: true }}
            value={newSession.date}
            onChange={(e) => setNewSession((p) => ({ ...p, date: e.target.value }))}
            fullWidth
          />
          <TextField
            type="number"
            label="Длительность (часы)"
            value={newSession.durationHours}
            onChange={(e) =>
              setNewSession((p) => ({
                ...p,
                durationHours: Math.max(0.5, parseFloat(e.target.value) || 0.5)
              }))
            }
            inputProps={{ min: 0.5, step: 0.5 }}
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIsSessionDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleAddSession} variant="contained" sx={{ borderRadius: 2 }}>
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={isKBJUDialogOpen} onClose={() => setIsKBJUDialogOpen(false)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>Запись КБЖУ</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            type="date"
            label="Дата"
            InputLabelProps={{ shrink: true }}
            value={newKBJU.date}
            onChange={(e) => setNewKBJU((p) => ({ ...p, date: e.target.value }))}
            fullWidth
          />
          <TextField
            type="number"
            label="Калории"
            value={newKBJU.calories || ''}
            onChange={(e) =>
              setNewKBJU((p) => ({ ...p, calories: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
          />
          <TextField
            type="number"
            label="Белки (г)"
            value={newKBJU.protein || ''}
            onChange={(e) =>
              setNewKBJU((p) => ({ ...p, protein: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
          />
          <TextField
            type="number"
            label="Жиры (г)"
            value={newKBJU.fat || ''}
            onChange={(e) =>
              setNewKBJU((p) => ({ ...p, fat: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
          />
          <TextField
            type="number"
            label="Углеводы (г)"
            value={newKBJU.carbs || ''}
            onChange={(e) =>
              setNewKBJU((p) => ({ ...p, carbs: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIsKBJUDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleAddKBJU} variant="contained" sx={{ borderRadius: 2 }}>
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

const SessionCard: React.FC<{
  session: SportSession;
  onMarkAttended: () => void;
  onMarkNotAttended: () => void;
  onDelete: () => void;
}> = ({ session, onMarkAttended, onMarkNotAttended, onDelete }) => {
  const isNeutral = session.attended == null;
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderRadius: 2,
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        transition: 'all 0.2s',
        bgcolor: isNeutral ? 'background.paper' : session.attended ? 'rgba(34, 197, 94, 0.08)' : 'action.hover',
        borderColor: isNeutral ? 'divider' : session.attended ? 'success.light' : 'divider',
        '&:hover': { bgcolor: isNeutral ? 'action.hover' : session.attended ? 'rgba(34, 197, 94, 0.12)' : 'action.selected' }
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <Button
          size="small"
          variant={session.attended === true ? 'contained' : 'outlined'}
          color="success"
          onClick={onMarkAttended}
          sx={{ textTransform: 'none', minWidth: 90 }}
        >
          Посетил
        </Button>
        <Button
          size="small"
          variant={session.attended === false ? 'contained' : 'outlined'}
          color="inherit"
          onClick={onMarkNotAttended}
          sx={{ textTransform: 'none', minWidth: 100 }}
        >
          Не посетил
        </Button>
      </Stack>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body1" fontWeight={600}>
          {session.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {dayjs(session.date).format('DD.MM.YYYY')} • {ACTUAL_DURATION_HOURS} ч
          {session.attended === true && ' (→ 2 ч в цель)'}
        </Typography>
      </Box>
      <Tooltip title="Удалить">
        <IconButton
          size="small"
          color="error"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="Удалить тренировку"
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    </Paper>
  );
};
