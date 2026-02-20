import React, { useMemo, useState, useEffect } from 'react';
import {
  Avatar,
  Box,
  Divider,
  Grid,
  List,
  ListItem,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Select,
  FormControl,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Collapse,
  Checkbox,
  FormControlLabel,
  FormGroup
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import dayjs from 'dayjs';
import { useStudents } from '../context/StudentsContext';
import { useEvents } from '../context/EventsContext';
import { Payment, Student, StudentLesson, ScheduleEvent } from '../types';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid
} from 'recharts';

const LESSON_STATUS_ORDER: Record<string, number> = {
  PLANNED: 0,
  RESCHEDULED: 1,
  DONE: 2,
  CANCELLED: 3
};

/** Таблица перевода первичных баллов в тестовые (изображение) */
const PRIMARY_TO_TEST_SCORE_TABLE: Record<number, number> = {
  1: 7,
  2: 14,
  3: 20,
  4: 27,
  5: 34,
  6: 40,
  7: 43,
  8: 46,
  9: 48,
  10: 51,
  11: 54,
  12: 56,
  13: 59,
  14: 62,
  15: 64,
  16: 67,
  17: 70,
  18: 72,
  19: 75,
  20: 78,
  21: 80,
  22: 83,
  23: 85,
  24: 88,
  25: 90,
  26: 93,
  27: 95,
  28: 98,
  29: 100
};

/** Вычисляет первичный балл на основе решённых заданий */
function calculatePrimaryScore(solvedTasks: number[]): number {
  let score = 0;
  for (const taskNum of solvedTasks) {
    if (taskNum === 26 || taskNum === 27) {
      score += 2; // Задания 26 и 27 весят по 2 первичных балла
    } else if (taskNum >= 1 && taskNum <= 27) {
      score += 1; // Остальные задания по 1 баллу
    }
  }
  return score;
}

/** Переводит первичный балл в тестовый по таблице */
function convertToTestScore(primaryScore: number): number | null {
  if (primaryScore === 0) return null;
  return PRIMARY_TO_TEST_SCORE_TABLE[primaryScore] ?? null;
}

const StudentDetails: React.FC<{
  student: Student;
  onChange: (student: Student) => void;
  onAddLesson?: (data: Omit<StudentLesson, 'id'>) => Promise<StudentLesson>;
  onUpdateLesson?: (lessonId: string, patch: Partial<StudentLesson>) => void;
  onAddLessonEvent?: (event: Omit<ScheduleEvent, 'id'> | ScheduleEvent) => void | Promise<unknown>;
  onDeleteLesson?: (lessonId: string) => void;
  onRescheduleLesson?: (lessonId: string, newDate: string) => void;
  onAddPayment?: (data: Omit<Payment, 'id'>) => Promise<Payment>;
  onUpdatePayment?: (paymentId: string, patch: Partial<Payment>) => void;
  onDeletePayment?: (paymentId: string) => void;
  onDeleteStudent?: () => void;
}> = ({
  student,
  onChange,
  onAddLesson,
  onUpdateLesson,
  onAddLessonEvent,
  onDeleteLesson,
  onRescheduleLesson,
  onAddPayment,
  onUpdatePayment,
  onDeletePayment,
  onDeleteStudent
}) => {
  const [isLessonDialogOpen, setIsLessonDialogOpen] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isRescheduleDialogOpen, setIsRescheduleDialogOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<{
    date: string;
    topic: string;
    homework: string;
    controlWork: string;
    solvedTasks: number[];
    topicComment: string;
    studentComment: string;
  }>({
    date: dayjs().format('YYYY-MM-DD'),
    topic: '',
    homework: '',
    controlWork: '',
    solvedTasks: [],
    topicComment: '',
    studentComment: ''
  });
  const [paymentForLessonId, setPaymentForLessonId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING'>('PAID');
  const [paymentDate, setPaymentDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [rescheduleLessonId, setRescheduleLessonId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [expandedLessonId, setExpandedLessonId] = useState<string | null>(null);

  const progressData = student.lessons
    .filter((l) => {
      if (l.status !== 'DONE') return false;
      const solvedTasks = l.solvedTasks ?? [];
      if (solvedTasks.length > 0) {
        const primaryScore = calculatePrimaryScore(solvedTasks);
        return convertToTestScore(primaryScore) !== null;
      }
      return typeof l.testScore === 'number';
    })
    .sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf())
    .map((l) => {
      const solvedTasks = l.solvedTasks ?? [];
      let testScore: number;
      if (solvedTasks.length > 0) {
        const primaryScore = calculatePrimaryScore(solvedTasks);
        testScore = convertToTestScore(primaryScore) ?? (l.testScore ?? 0);
      } else {
        testScore = l.testScore ?? 0;
      }
      return {
        date: dayjs(l.date).format('DD.MM'),
        score: testScore
      };
    });

  const totalPaid = student.payments
    .filter((p) => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);
  const totalPending = student.payments
    .filter((p) => p.status === 'PENDING')
    .reduce((sum, p) => sum + p.amount, 0);

  const [showDetails, setShowDetails] = useState(false);

  const sortedLessons = useMemo(() => {
    const list = [...student.lessons];
    return list.sort((a, b) => {
      const orderA = LESSON_STATUS_ORDER[a.status] ?? 2;
      const orderB = LESSON_STATUS_ORDER[b.status] ?? 2;
      if (orderA !== orderB) return orderA - orderB;
      return dayjs(a.date).valueOf() - dayjs(b.date).valueOf();
    });
  }, [student.lessons]);

  /** Получает последнее занятие ученика с решёнными заданиями (самое свежее по дате) */
  const getLastLessonWithTasks = useMemo(() => {
    if (student.lessons.length === 0) return null;
    // Сортируем по дате (от новых к старым) и ищем первое с решёнными заданиями
    const sortedByDate = [...student.lessons].sort((a, b) => 
      dayjs(b.date).valueOf() - dayjs(a.date).valueOf()
    );
    // Ищем последнее занятие, у которого есть решённые задания
    const lastWithTasks = sortedByDate.find((l) => l.solvedTasks && l.solvedTasks.length > 0);
    // Если есть занятие с заданиями - возвращаем его, иначе возвращаем просто последнее
    return lastWithTasks ?? sortedByDate[0];
  }, [student.lessons]);

  // Автоматически копируем задания при открытии диалога (для новых и редактируемых занятий без заданий)
  useEffect(() => {
    if (isLessonDialogOpen) {
      const lastLessonSolvedTasks = getLastLessonWithTasks?.solvedTasks ?? [];
      if (lastLessonSolvedTasks.length > 0 && editingLesson.solvedTasks.length === 0) {
        // Если заданий нет - копируем из последнего занятия с заданиями
        setEditingLesson((prev) => ({
          ...prev,
          solvedTasks: [...lastLessonSolvedTasks]
        }));
      }
    }
  }, [isLessonDialogOpen, getLastLessonWithTasks]);


  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 600, mb: 2 }}>
        {student.name}
      </Typography>

      <Paper sx={{ p: 1.5, mb: 2, backgroundColor: 'action.hover' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            Контакты • Тариф • Заметки
          </Typography>
          <Button
            size="medium"
            startIcon={<EditIcon />}
            onClick={() => setShowDetails(!showDetails)}
            variant="outlined"
          >
            {showDetails ? 'Скрыть' : 'Редактировать'}
          </Button>
        </Stack>
        {!showDetails && (
          <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body1" color="text.secondary">
              <strong>Контакты:</strong> {student.contacts || 'не указаны'}
            </Typography>
            <Typography variant="body1" color="text.secondary">
              <strong>Тариф:</strong> {student.tariff}
            </Typography>
            {student.notes && (
              <Typography variant="body1" color="text.secondary">
                <strong>Заметки:</strong> {student.notes}
              </Typography>
            )}
          </Stack>
        )}
        <Collapse in={showDetails}>
          <Grid container spacing={1.5} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Имя"
                value={student.name}
                onChange={(e) => onChange({ ...student, name: e.target.value })}
                fullWidth
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Контакты"
                value={student.contacts}
                onChange={(e) => onChange({ ...student, contacts: e.target.value })}
                fullWidth
                size="small"
              />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField
                label="Тариф"
                value={student.tariff}
                onChange={(e) => onChange({ ...student, tariff: e.target.value })}
                fullWidth
                size="small"
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                label="Заметки"
                value={student.notes ?? ''}
                onChange={(e) => onChange({ ...student, notes: e.target.value })}
                fullWidth
                size="small"
              />
            </Grid>
            {onDeleteStudent && (
              <Grid item xs={12} sx={{ pt: 1 }}>
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => {
                    if (window.confirm(`Удалить ученика «${student.name}»? Занятия и платежи тоже будут удалены.`)) {
                      onDeleteStudent();
                    }
                  }}
                >
                  Удалить ученика
                </Button>
              </Grid>
            )}
          </Grid>
        </Collapse>
      </Paper>

      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 2, height: 250 }}>
            <Typography variant="subtitle1" color="text.secondary" gutterBottom fontWeight={600}>
              График баллов за тесты
            </Typography>
            {progressData.length === 0 ? (
              <Typography variant="body1" color="text.secondary">
                Оценки за тесты пока не добавлены.
              </Typography>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progressData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 2, height: 250 }}>
            <Typography variant="subtitle1" color="text.secondary" gutterBottom fontWeight={600}>
              Финансы
            </Typography>
            <Stack direction="row" spacing={2} sx={{ mb: 1 }}>
              <Chip
                label={`Оплачено: ${totalPaid} ₽`}
                color="success"
                sx={{ fontWeight: 600, fontSize: '0.875rem' }}
              />
              <Chip
                label={`Ожидается: ${totalPending} ₽`}
                color="warning"
                sx={{ fontWeight: 600, fontSize: '0.875rem' }}
              />
            </Stack>
            <Divider sx={{ my: 1 }} />
            <List dense sx={{ maxHeight: 180, overflow: 'auto' }}>
              {student.payments.map((p) => (
                <ListItem key={p.id}>
                  <ListItemText
                    primary={`${p.amount} ₽`}
                    secondary={dayjs(p.date).format('DD.MM.YYYY')}
                    primaryTypographyProps={{ fontSize: '0.875rem' }}
                    secondaryTypographyProps={{ fontSize: '0.75rem' }}
                  />
                  <FormControl size="small" sx={{ minWidth: 120 }}>
                    <Select
                      value={p.status}
                      onChange={(e) => {
                        const newStatus = e.target.value as 'PAID' | 'PENDING';
                        onUpdatePayment?.(p.id, { status: newStatus });
                      }}
                      sx={{ fontSize: '0.875rem', height: 28 }}
                    >
                      <MenuItem value="PAID">Оплачено</MenuItem>
                      <MenuItem value="PENDING">Ожидание</MenuItem>
                    </Select>
                  </FormControl>
                  {onDeletePayment && (
                    <IconButton size="small" color="error" onClick={() => onDeletePayment(p.id)} title="Удалить оплату">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  )}
                </ListItem>
              ))}
              {student.payments.length === 0 && (
                <Typography variant="body1" color="text.secondary">
                  Платежи ещё не добавлены.
                </Typography>
              )}
            </List>
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper sx={{ p: 2.5, border: '2px solid', borderColor: 'primary.main' }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
              <Typography variant="h6" color="primary">
                Занятия
              </Typography>
              <Button
                variant="contained"
                color="primary"
                size="medium"
                onClick={() => {
                  setEditingLessonId(null);
                  // Копируем выбранные задания из последнего занятия с заданиями
                  const lastLessonSolvedTasks = getLastLessonWithTasks?.solvedTasks ?? [];
                  setEditingLesson({
                    date: dayjs().format('YYYY-MM-DD'),
                    topic: '',
                    homework: '',
                    controlWork: '',
                    solvedTasks: lastLessonSolvedTasks.length > 0 ? [...lastLessonSolvedTasks] : [], // Копируем массив
                    topicComment: '',
                    studentComment: ''
                  });
                  setIsLessonDialogOpen(true);
                }}
              >
                + Добавить занятие
              </Button>
            </Stack>
            <List dense>
              {sortedLessons.map((l) => (
                <ListItem key={l.id} alignItems="flex-start" disableGutters>
                  <Paper
                    sx={{
                      p: 1,
                      mb: 0.5,
                      display: 'flex',
                      alignItems: 'flex-start',
                      width: '100%',
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor:
                        expandedLessonId === l.id ? 'primary.main' : 'divider',
                      backgroundColor:
                        l.status === 'PLANNED'
                          ? '#FEF3C7'
                          : l.status === 'DONE'
                          ? '#C7D2FE'
                          : l.status === 'RESCHEDULED'
                          ? '#FEE2E2'
                          : '#FECACA',
                      cursor: 'pointer'
                    }}
                    onClick={() =>
                      setExpandedLessonId((prev) => (prev === l.id ? null : l.id))
                    }
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{ flexGrow: 1 }}
                    >
                      <IconButton
                        size="small"
                        sx={{ mr: 0.5 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedLessonId((prev) => (prev === l.id ? null : l.id));
                        }}
                      >
                        {expandedLessonId === l.id ? (
                          <ExpandLessIcon fontSize="small" />
                        ) : (
                          <ExpandMoreIcon fontSize="small" />
                        )
                        }
                      </IconButton>
                      <Box>
                        <Typography variant="body1" sx={{ fontWeight: 500 }}>
                          {dayjs(l.date).format('DD.MM.YYYY')} — {l.topic}
                        </Typography>
                        {expandedLessonId === l.id && (
                          <Box sx={{ mt: 0.5 }}>
                            <Typography variant="body2" display="block" sx={{ fontWeight: 600 }}>
                              Статус:{' '}
                              {l.status === 'PLANNED'
                                ? 'Запланировано'
                                : l.status === 'DONE'
                                ? 'Проведено'
                                : l.status === 'RESCHEDULED'
                                ? 'Перенесено'
                                : 'Отменено'}
                            </Typography>
                            {l.homework && (
                              <Typography variant="body2" display="block">
                                ДЗ: {l.homework}
                              </Typography>
                            )}
                            {l.controlWork && (
                              <Typography variant="body2" display="block">
                                Контрольная: {l.controlWork}
                              </Typography>
                            )}
                            {(() => {
                              const solvedTasks = l.solvedTasks ?? [];
                              if (solvedTasks.length === 0 && typeof l.testScore !== 'number') return null;
                              
                              const primaryScore = solvedTasks.length > 0 
                                ? calculatePrimaryScore(solvedTasks) 
                                : null;
                              const testScore = primaryScore !== null 
                                ? convertToTestScore(primaryScore) 
                                : l.testScore ?? null;
                              
                              if (testScore === null) return null;
                              
                              return (
                                <Box sx={{ mt: 0.5 }}>
                                  <Typography variant="body2" display="block">
                                    <strong>Баллы ЕГЭ:</strong> {testScore}
                                  </Typography>
                                  {solvedTasks.length > 0 && (
                                    <Typography variant="caption" color="text.secondary" display="block">
                                      Первичный: {primaryScore} | Решено заданий: {solvedTasks.join(', ')}
                                    </Typography>
                                  )}
                                </Box>
                              );
                            })()}
                            {l.topicComment && (
                              <Typography variant="body2" display="block">
                                Описание работы: {l.topicComment}
                              </Typography>
                            )}
                            {l.studentComment && (
                              <Typography variant="body2" display="block">
                                Комментарий по ученику: {l.studentComment}
                              </Typography>
                            )}
                            <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                              <Button
                                size="medium"
                                variant="text"
                                sx={{ p: 0, minWidth: 'auto' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingLessonId(l.id);
                                  // Если у занятия нет заданий, копируем из предыдущего занятия
                                  const currentTasks = l.solvedTasks ?? [];
                                  let tasksToUse = currentTasks;
                                  if (currentTasks.length === 0) {
                                    // Ищем предыдущее занятие с заданиями (раньше по дате)
                                    const sortedByDate = [...student.lessons].sort((a, b) => 
                                      dayjs(b.date).valueOf() - dayjs(a.date).valueOf()
                                    );
                                    const currentIndex = sortedByDate.findIndex(lesson => lesson.id === l.id);
                                    // Ищем предыдущее занятие с заданиями
                                    for (let i = currentIndex + 1; i < sortedByDate.length; i++) {
                                      const prevLesson = sortedByDate[i];
                                      if (prevLesson.solvedTasks && prevLesson.solvedTasks.length > 0) {
                                        tasksToUse = [...prevLesson.solvedTasks];
                                        break;
                                      }
                                    }
                                    // Если не нашли предыдущее, ищем любое занятие с заданиями
                                    if (tasksToUse.length === 0) {
                                      const lastWithTasks = sortedByDate.find((lesson) => 
                                        lesson.solvedTasks && lesson.solvedTasks.length > 0
                                      );
                                      if (lastWithTasks) {
                                        tasksToUse = [...lastWithTasks.solvedTasks];
                                      }
                                    }
                                  }
                                  setEditingLesson({
                                    date: dayjs(l.date).format('YYYY-MM-DD'),
                                    topic: l.topic,
                                    homework: l.homework ?? '',
                                    controlWork: l.controlWork ?? '',
                                    solvedTasks: tasksToUse,
                                    topicComment: l.topicComment ?? '',
                                    studentComment: l.studentComment ?? ''
                                  });
                                  setIsLessonDialogOpen(true);
                                }}
                              >
                                Редактировать
                              </Button>
                              <Button
                                size="medium"
                                variant="text"
                                color="error"
                                sx={{ p: 0, minWidth: 'auto' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (window.confirm('Удалить это занятие? Событие в календаре тоже будет удалено.')) {
                                    onDeleteLesson?.(l.id);
                                  }
                                }}
                              >
                                Удалить
                              </Button>
                            </Stack>
                          </Box>
                        )}
                      </Box>
                    </Stack>
                    <FormControl
                      size="small"
                      sx={{ minWidth: 140, ml: 1 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Select
                        key={l.id + l.status}
                        value={l.status}
                        onChange={(e) => {
                          const newStatus = e.target.value as 'PLANNED' | 'DONE' | 'RESCHEDULED' | 'CANCELLED';
                          if (newStatus === 'DONE' && l.status !== 'DONE') {
                            onUpdateLesson?.(l.id, { status: 'DONE' });

                            const match = student.tariff.match(/\d+/);
                            const defaultAmount =
                              match && !Number.isNaN(Number(match[0])) ? match[0] : '0';
                            setPaymentForLessonId(l.id);
                            setPaymentAmount(defaultAmount);
                            setPaymentStatus('PAID');
                            setPaymentDate(dayjs().format('YYYY-MM-DD'));
                            setIsPaymentDialogOpen(true);
                          } else if (newStatus === 'RESCHEDULED' && l.status !== 'RESCHEDULED') {
                            setRescheduleLessonId(l.id);
                            setRescheduleDate(dayjs(l.date).format('YYYY-MM-DD'));
                            setIsRescheduleDialogOpen(true);
                          } else if (newStatus === 'CANCELLED' || newStatus === 'PLANNED') {
                            onUpdateLesson?.(l.id, { status: newStatus });
                          }
                        }}
                        sx={{ fontSize: '0.875rem' }}
                      >
                        <MenuItem value="PLANNED">Запланировано</MenuItem>
                        <MenuItem value="DONE">Проведено</MenuItem>
                        <MenuItem value="RESCHEDULED">Перенесено</MenuItem>
                        <MenuItem value="CANCELLED">Отменено</MenuItem>
                      </Select>
                    </FormControl>
                  </Paper>
                </ListItem>
              ))}
              {student.lessons.length === 0 && (
                <Typography variant="body1" color="text.secondary">
                  Занятия ещё не добавлены.
                </Typography>
              )}
            </List>
          </Paper>
        </Grid>
      </Grid>

        <Dialog
          open={isLessonDialogOpen}
          onClose={() => {
            setIsLessonDialogOpen(false);
            setEditingLessonId(null);
            setEditingLesson({
              date: dayjs().format('YYYY-MM-DD'),
              topic: '',
              homework: '',
              controlWork: '',
              solvedTasks: [],
              topicComment: '',
              studentComment: ''
            });
          }}
          fullWidth
          maxWidth="sm"
        >
        <DialogTitle>{editingLessonId ? 'Редактировать занятие' : 'Новое занятие'}</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            type="date"
            label="Дата"
            InputLabelProps={{ shrink: true }}
            value={editingLesson.date}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, date: e.target.value }))
            }
            fullWidth
          />
          <TextField
            label="Тема занятия"
            value={editingLesson.topic}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, topic: e.target.value }))
            }
            fullWidth
          />
          <TextField
            label="Домашнее задание"
            value={editingLesson.homework}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, homework: e.target.value }))
            }
            fullWidth
          />
          <TextField
            label="Контрольная / тест"
            value={editingLesson.controlWork}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, controlWork: e.target.value }))
            }
            fullWidth
          />
          {/* Выбор решённых заданий ЕГЭ */}
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Решённые задания ЕГЭ
              </Typography>
              {!editingLessonId && editingLesson.solvedTasks.length > 0 && getLastLessonWithTasks?.solvedTasks && 
               JSON.stringify([...editingLesson.solvedTasks].sort()) === JSON.stringify([...getLastLessonWithTasks.solvedTasks].sort()) && (
                <Chip 
                  label="Скопировано из предыдущего занятия" 
                  size="small" 
                  color="info" 
                  sx={{ fontSize: '0.7rem', height: 20 }}
                />
              )}
            </Stack>
            <FormGroup>
              <Grid container spacing={1}>
                {Array.from({ length: 27 }, (_, i) => {
                  const taskNum = i + 1;
                  const isChecked = editingLesson.solvedTasks.includes(taskNum);
                  const weight = taskNum === 26 || taskNum === 27 ? 2 : 1;
                  
                  return (
                    <Grid item xs={6} sm={4} md={3} key={taskNum}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={isChecked}
                            onChange={(e) => {
                              const newTasks = e.target.checked
                                ? [...editingLesson.solvedTasks, taskNum].sort((a, b) => a - b)
                                : editingLesson.solvedTasks.filter((t) => t !== taskNum);
                              // Автоматически пересчитываем баллы при изменении заданий
                              setEditingLesson((prev) => ({ ...prev, solvedTasks: newTasks }));
                            }}
                            size="small"
                          />
                        }
                        label={
                          <Typography variant="body2">
                            Задание {taskNum}
                            {weight === 2 && <span style={{ color: '#d32f2f', fontWeight: 600 }}> (×2)</span>}
                          </Typography>
                        }
                      />
                    </Grid>
                  );
                })}
              </Grid>
            </FormGroup>
            <Box sx={{ mt: 2, p: 1.5, bgcolor: 'background.default', borderRadius: 1 }}>
              {editingLesson.solvedTasks.length > 0 ? (
                <>
                  <Typography variant="body2" sx={{ mb: 0.5 }}>
                    <strong>Первичный балл:</strong> {calculatePrimaryScore(editingLesson.solvedTasks)}
                  </Typography>
                  <Typography variant="body2" color="primary.main" sx={{ fontWeight: 600 }}>
                    <strong>Тестовый балл:</strong> {convertToTestScore(calculatePrimaryScore(editingLesson.solvedTasks)) ?? '—'}
                  </Typography>
                </>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Выберите решённые задания для автоматического подсчёта баллов
                </Typography>
              )}
            </Box>
          </Box>
          <TextField
            label="Описание работы"
            value={editingLesson.topicComment}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, topicComment: e.target.value }))
            }
            fullWidth
            multiline
            minRows={2}
          />
          <TextField
            label="Комментарии по ученику"
            value={editingLesson.studentComment}
            onChange={(e) =>
              setEditingLesson((prev) => ({ ...prev, studentComment: e.target.value }))
            }
            fullWidth
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setIsLessonDialogOpen(false);
              setEditingLessonId(null);
              setEditingLesson({
                date: dayjs().format('YYYY-MM-DD'),
                topic: '',
                homework: '',
                controlWork: '',
                solvedTasks: [],
                topicComment: '',
                studentComment: ''
              });
            }}
          >
            Отмена
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              const primaryScore = calculatePrimaryScore(editingLesson.solvedTasks);
              const testScore = convertToTestScore(primaryScore);
              
              const baseData: Omit<StudentLesson, 'id' | 'status'> = {
                date: dayjs(editingLesson.date).toISOString(),
                topic: editingLesson.topic,
                homework: editingLesson.homework || undefined,
                controlWork: editingLesson.controlWork || undefined,
                solvedTasks: editingLesson.solvedTasks.length > 0 ? editingLesson.solvedTasks : undefined,
                testScore: testScore ?? undefined,
                topicComment: editingLesson.topicComment || undefined,
                studentComment: editingLesson.studentComment || undefined
              };

              if (editingLessonId) {
                if (onUpdateLesson) {
                  onUpdateLesson(editingLessonId, { ...baseData });
                } else {
                  const updatedLessons = student.lessons.map((lesson) =>
                    lesson.id === editingLessonId ? { ...lesson, ...baseData } : lesson
                  );
                  onChange({ ...student, lessons: updatedLessons });
                }
              } else if (onAddLesson) {
                const created = await onAddLesson({ status: 'PLANNED', ...baseData });
                await onAddLessonEvent?.({
                  title: `Занятие с учеником: ${student.name}`,
                  type: 'TUTORING',
                  start: dayjs(created.date).hour(10).minute(0).toISOString(),
                  end: dayjs(created.date).hour(11).minute(0).toISOString(),
                  color: '#F59E0B',
                  linkedStudentId: student.id,
                  linkedLessonId: created.id
                });
              } else {
                const newLesson: StudentLesson = {
                  id: String(Date.now()),
                  status: 'PLANNED',
                  ...baseData
                };
                onAddLessonEvent?.({
                  id: `ev_${newLesson.id}`,
                  title: `Занятие с учеником: ${student.name}`,
                  type: 'TUTORING',
                  start: dayjs(newLesson.date).hour(10).minute(0).toISOString(),
                  end: dayjs(newLesson.date).hour(11).minute(0).toISOString(),
                  color: '#F59E0B',
                  linkedStudentId: student.id,
                  linkedLessonId: newLesson.id
                });
                onChange({ ...student, lessons: [...student.lessons, newLesson] });
              }
              setEditingLessonId(null);
              setEditingLesson({
                date: dayjs().format('YYYY-MM-DD'),
                topic: '',
                homework: '',
                controlWork: '',
                solvedTasks: [],
                topicComment: '',
                studentComment: ''
              });
              setIsLessonDialogOpen(false);
            }}
          >
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={isPaymentDialogOpen}
        onClose={() => setIsPaymentDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Оплата занятия</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="body2">
            Были ли оплачены проведённые занятия? Укажи сумму и статус оплаты.
          </Typography>
          <TextField
            type="date"
            label="Дата оплаты"
            InputLabelProps={{ shrink: true }}
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            fullWidth
          />
          <TextField
            label="Сумма"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
            fullWidth
          />
          <TextField
            select
            label="Статус"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'PENDING')}
            fullWidth
          >
            <MenuItem value="PAID">Оплачено</MenuItem>
            <MenuItem value="PENDING">Ожидается</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsPaymentDialogOpen(false)}>Пропустить</Button>
          <Button
            variant="contained"
            onClick={async () => {
              if (!paymentForLessonId) {
                setIsPaymentDialogOpen(false);
                return;
              }
              if (onAddPayment) {
                await onAddPayment({
                  date: dayjs(paymentDate).toISOString(),
                  amount: Number(paymentAmount) || 0,
                  status: paymentStatus
                });
              } else {
                const payment: Payment = {
                  id: String(Date.now()),
                  date: dayjs(paymentDate).toISOString(),
                  amount: Number(paymentAmount) || 0,
                  status: paymentStatus
                };
                onChange({ ...student, payments: [...student.payments, payment] });
              }
              setIsPaymentDialogOpen(false);
            }}
          >
            Сохранить оплату
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={isRescheduleDialogOpen}
        onClose={() => setIsRescheduleDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Перенос занятия</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <TextField
            type="date"
            label="Новая дата"
            InputLabelProps={{ shrink: true }}
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsRescheduleDialogOpen(false)}>Отмена</Button>
          <Button
            variant="contained"
            onClick={() => {
              if (!rescheduleLessonId) {
                setIsRescheduleDialogOpen(false);
                return;
              }
              const updatedLessons: StudentLesson[] = student.lessons.map((lesson) =>
                lesson.id === rescheduleLessonId
                  ? {
                      ...lesson,
                      date: dayjs(rescheduleDate).toISOString(),
                      status: 'RESCHEDULED'
                    }
                  : lesson
              );
              onChange({ ...student, lessons: updatedLessons });
              onRescheduleLesson?.(rescheduleLessonId, rescheduleDate);
              setIsRescheduleDialogOpen(false);
            }}
          >
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export const StudentsPage: React.FC = () => {
  const {
    students,
    addStudent,
    patchStudent,
    deleteStudent,
    deleteLesson,
    updateLesson,
    addLesson,
    addPayment,
    updatePayment,
    deletePayment
  } = useStudents();
  const { events, addEvent, deleteEvent, updateEvent } = useEvents();
  const [selectedId, setSelectedId] = useState<string | null>(
    students.length ? students[0].id : null
  );
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newStudent, setNewStudent] = useState<{
    name: string;
    contacts: string;
    tariff: string;
    notes: string;
  }>({
    name: '',
    contacts: '',
    tariff: '',
    notes: ''
  });

  const selected =
    students.find((s) => s.id === selectedId) ?? (students.length ? students[0] : undefined);

  const handleUpdateSelected = (updated: Student) => {
    patchStudent(updated.id, {
      name: updated.name,
      avatarColor: updated.avatarColor,
      contacts: updated.contacts,
      tariff: updated.tariff,
      notes: updated.notes,
    });
  };

  const handleAddStudent = async () => {
    if (!newStudent.name.trim()) return;
    const created = await addStudent({
      name: newStudent.name.trim(),
      avatarColor: '#6366F1',
      contacts: newStudent.contacts,
      tariff: newStudent.tariff || 'Разовое занятие',
      notes: newStudent.notes,
    });
    setSelectedId(created.id);
    setIsDialogOpen(false);
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
            Ученики
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            База учеников с занятиями, прогрессом и оплатами.
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" spacing={2}>
          <FormControl size="medium" sx={{ minWidth: 200 }}>
            <Select
              value={selectedId || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              displayEmpty
            >
              {students.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.name}
                </MenuItem>
              ))}
              {students.length === 0 && (
                <MenuItem value="" disabled>
                  Нет учеников
                </MenuItem>
              )}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            color="primary"
            size="medium"
            onClick={() => setIsDialogOpen(true)}
          >
            + Добавить ученика
          </Button>
        </Stack>
      </Stack>

      <Paper sx={{ p: 2, mt: 1 }}>
        {selected ? (
          <StudentDetails
            student={selected}
            onChange={handleUpdateSelected}
            onAddLesson={selected ? (data) => addLesson(selected.id, data) : undefined}
            onUpdateLesson={
              selected ? (lessonId, patch) => updateLesson(selected.id, lessonId, patch) : undefined
            }
            onAddLessonEvent={addEvent}
            onAddPayment={selected ? (data) => addPayment(selected.id, data) : undefined}
            onUpdatePayment={selected ? (paymentId, patch) => updatePayment(selected.id, paymentId, patch) : undefined}
            onDeletePayment={selected ? (paymentId) => deletePayment(selected.id, paymentId) : undefined}
            onDeleteStudent={
              selected
                ? () => {
                    deleteStudent(selected.id);
                    const rest = students.filter((s) => s.id !== selected.id);
                    setSelectedId(rest[0]?.id ?? '');
                  }
                : undefined
            }
            onDeleteLesson={(lessonId) => {
              const eventToDelete = events.find((e) => e.linkedLessonId === lessonId);
              if (eventToDelete) deleteEvent(eventToDelete.id);
              deleteLesson(selected.id, lessonId);
            }}
            onRescheduleLesson={async (lessonId, newDate) => {
              const lesson = selected.lessons.find((l) => l.id === lessonId);
              const oldDateStr = lesson ? dayjs(lesson.date).format('YYYY-MM-DD') : null;
              updateLesson(selected.id, lessonId, { date: dayjs(newDate).toISOString(), status: 'RESCHEDULED' });
              const ev = events.find((e) => e.linkedLessonId === lessonId);
              if (!ev) return;
              const oldStart = dayjs(ev.start);
              const oldEnd = dayjs(ev.end);
              const newStart = dayjs(newDate).hour(oldStart.hour()).minute(oldStart.minute()).second(0, 0);
              const newEnd = dayjs(newDate).hour(oldEnd.hour()).minute(oldEnd.minute()).second(0, 0);
              if (ev.recurrenceType === 'WEEKLY' && oldDateStr) {
                const rescheduled = ev.rescheduledOccurrences ?? [];
                const nextRescheduled = rescheduled.includes(oldDateStr) ? rescheduled : [...rescheduled, oldDateStr];
                updateEvent(ev.id, { rescheduledOccurrences: nextRescheduled });
                const newLesson = await addLesson(selected.id, {
                  date: newStart.toISOString(),
                  topic: lesson?.topic ?? '',
                  homework: lesson?.homework ?? '',
                  controlWork: lesson?.controlWork ?? false,
                  testScore: lesson?.testScore ?? undefined,
                  topicComment: lesson?.topicComment ?? '',
                  studentComment: lesson?.studentComment ?? '',
                  status: 'PLANNED'
                });
                await addEvent({
                  title: ev.title,
                  type: ev.type,
                  start: newStart.toISOString(),
                  end: newEnd.toISOString(),
                  color: ev.color,
                  linkedStudentId: ev.linkedStudentId,
                  linkedLessonId: newLesson.id,
                  recurrenceType: 'ONCE',
                });
              } else {
                updateEvent(ev.id, { start: newStart.toISOString(), end: newEnd.toISOString() });
              }
            }}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            Добавьте первого ученика.
          </Typography>
        )}
      </Paper>

      <Dialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Новый ученик</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Имя"
            value={newStudent.name}
            onChange={(e) => setNewStudent((prev) => ({ ...prev, name: e.target.value }))}
            fullWidth
          />
          <TextField
            label="Контакты"
            value={newStudent.contacts}
            onChange={(e) => setNewStudent((prev) => ({ ...prev, contacts: e.target.value }))}
            fullWidth
          />
          <TextField
            label="Тариф"
            value={newStudent.tariff}
            onChange={(e) => setNewStudent((prev) => ({ ...prev, tariff: e.target.value }))}
            fullWidth
          />
          <TextField
            label="Заметки"
            value={newStudent.notes}
            onChange={(e) => setNewStudent((prev) => ({ ...prev, notes: e.target.value }))}
            fullWidth
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleAddStudent} variant="contained">
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};


