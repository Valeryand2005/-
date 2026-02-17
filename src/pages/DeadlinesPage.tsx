import React, { useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Chip,
  Stack,
  ToggleButtonGroup,
  ToggleButton,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  FormControl,
  Select,
  IconButton
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import dayjs from 'dayjs';
import { useDeadlines } from '../context/DeadlinesContext';
import { Deadline, DeadlineStatus, DeadlineTask } from '../types';

type StatusFilter = 'all' | 'active' | 'done';
type PriorityFilter = 'all' | 'HIGH' | 'MEDIUM' | 'LOW';

const priorityConfig = {
  HIGH: { label: 'Высокий', color: '#EF4444' },
  MEDIUM: { label: 'Средний', color: '#F59E0B' },
  LOW: { label: 'Низкий', color: '#22C55E' }
};

const statusColumns: { status: DeadlineStatus; label: string; color: string }[] = [
  { status: 'TODO', label: 'К выполнению', color: '#94A3B8' },
  { status: 'IN_PROGRESS', label: 'В работе', color: '#3B82F6' },
  { status: 'DONE', label: 'Готово', color: '#22C55E' }
];

const getDaysUntil = (dueAt: string) => {
  const now = dayjs();
  const due = dayjs(dueAt);
  const diff = due.diff(now, 'day');
  if (diff < 0) return `Просрочено на ${Math.abs(diff)} дн.`;
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  return `Через ${diff} дн.`;
};

const getTaskPercent = (d: Deadline): number | null => {
  const tasks = d.tasks ?? [];
  if (tasks.length === 0) return null;
  const done = tasks.filter((t) => t.done).length;
  return Math.round((done / tasks.length) * 100);
};

export const DeadlinesPage: React.FC = () => {
  const { deadlines, addDeadline, updateDeadline, deleteDeadline } = useDeadlines();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Deadline | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [editingTasks, setEditingTasks] = useState<DeadlineTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [viewing, setViewing] = useState<Deadline | null>(null);

  const filteredByPriority = useMemo(() => {
    if (priorityFilter === 'all') return deadlines;
    return deadlines.filter((d) => d.priority === priorityFilter);
  }, [deadlines, priorityFilter]);

  const columnsToShow = useMemo(() => {
    if (statusFilter === 'active') return statusColumns.filter((c) => c.status !== 'DONE');
    if (statusFilter === 'done') return statusColumns.filter((c) => c.status === 'DONE');
    return statusColumns;
  }, [statusFilter]);

  const cardsByStatus = useMemo(() => {
    const map: Record<DeadlineStatus, Deadline[]> = { TODO: [], IN_PROGRESS: [], DONE: [] };
    filteredByPriority
      .sort((a, b) => dayjs(a.dueAt).valueOf() - dayjs(b.dueAt).valueOf())
      .forEach((d) => map[d.status].push(d));
    return map;
  }, [filteredByPriority]);

  const activeCount = deadlines.filter((d) => d.status !== 'DONE').length;
  const doneCount = deadlines.filter((d) => d.status === 'DONE').length;

  const openForCreate = () => {
    setEditing({
      id: '',
      subject: '',
      title: '',
      dueAt: dayjs().add(1, 'day').hour(18).minute(0).toISOString(),
      priority: 'MEDIUM',
      status: 'TODO',
      description: '',
      category: 'Работа',
      tasks: []
    });
    setEditingTasks([]);
    setNewTaskTitle('');
    setIsDialogOpen(true);
  };

  const openForEdit = (item: Deadline) => {
    setEditing(item);
    setEditingTasks(item.tasks ?? []);
    setNewTaskTitle('');
    setIsDialogOpen(true);
  };

  const handleDialogChange = (field: keyof Deadline, value: string | undefined) => {
    setEditing((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleSave = async () => {
    if (!editing || !editing.title.trim()) return;
    if (editing.id) {
      updateDeadline(editing.id, { ...editing, tasks: editingTasks });
    } else {
      await addDeadline({
        subject: editing.subject,
        title: editing.title,
        dueAt: editing.dueAt,
        priority: editing.priority,
        status: editing.status,
        description: editing.description,
        category: editing.category,
        tasks: editingTasks,
      });
    }
    setIsDialogOpen(false);
  };

  const handleStatusChange = (id: string, newStatus: DeadlineStatus) => {
    updateDeadline(id, { status: newStatus });
  };

  const handleAddTaskToEditing = () => {
    const title = newTaskTitle.trim();
    if (!title || !editing) return;
    const task: DeadlineTask = { id: String(Date.now()), title, done: false };
    setEditingTasks((prev) => [...prev, task]);
    setNewTaskTitle('');
  };

  const handleEditTaskTitle = (taskId: string, title: string) => {
    setEditingTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, title } : t)));
  };

  const handleRemoveTaskFromEditing = (taskId: string) => {
    setEditingTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleToggleViewingTask = (deadlineId: string, taskId: string) => {
    const d = deadlines.find((dl) => dl.id === deadlineId);
    if (!d) return;
    const currentTasks: DeadlineTask[] = d.tasks ?? [];
    const nextTasks = currentTasks.map((t) =>
      t.id === taskId ? { ...t, done: !t.done } : t
    );
    updateDeadline(deadlineId, { tasks: nextTasks });
    setViewing((prev) =>
      prev && prev.id === deadlineId ? { ...prev, tasks: nextTasks } : prev
    );
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
            Дедлайны
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Канбан: управление задачами по статусам
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openForCreate}
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
        >
          Добавить дедлайн
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Статус:
          </Typography>
          <ToggleButtonGroup
            value={statusFilter}
            exclusive
            onChange={(_, v) => v && setStatusFilter(v)}
            size="small"
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none' } }}
          >
            <ToggleButton value="all">Все колонки</ToggleButton>
            <ToggleButton value="active">Активные</ToggleButton>
            <ToggleButton value="done">Завершённые</ToggleButton>
          </ToggleButtonGroup>
          <Box sx={{ width: 24 }} />
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Приоритет:
          </Typography>
          <ToggleButtonGroup
            value={priorityFilter}
            exclusive
            onChange={(_, v) => v && setPriorityFilter(v)}
            size="small"
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none' } }}
          >
            <ToggleButton value="all">Все</ToggleButton>
            <ToggleButton value="HIGH">Высокий</ToggleButton>
            <ToggleButton value="MEDIUM">Средний</ToggleButton>
            <ToggleButton value="LOW">Низкий</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Paper>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: columnsToShow.map(() => '1fr').join(' '),
          gap: 2,
          alignItems: 'start',
          minHeight: 400
        }}
      >
        {columnsToShow.map((col) => {
          const cards = cardsByStatus[col.status];
          return (
            <Paper
              key={col.status}
              variant="outlined"
              sx={{
                borderRadius: 3,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                maxHeight: 'calc(100vh - 320px)',
                minHeight: 280,
                width: '100%',
                minWidth: 280
              }}
            >
              <Box
                sx={{
                  py: 1.5,
                  px: 2,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  bgcolor: col.color + '18',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexShrink: 0
                }}
              >
                <Typography variant="subtitle1" fontWeight={700} sx={{ color: col.color }}>
                  {col.label}
                </Typography>
                <Chip label={cards.length} size="small" sx={{ bgcolor: col.color, color: '#fff', fontWeight: 600 }} />
              </Box>
              <Stack
                spacing={1}
                sx={{
                  p: 1.5,
                  flex: 1,
                  overflow: 'auto',
                  minHeight: 0,
                  maxHeight: 520
                }}
                onDragOver={(e) => {
                  // Разрешаем перенос в колонку
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  if (!id) return;
                  // Меняем статус задачи при отпускании в колонку
                  if (cardsByStatus[col.status].some((d) => d.id === id)) {
                    // Уже в этой колонке – ничего не делаем
                    setDraggingId(null);
                    return;
                  }
                  handleStatusChange(id, col.status);
                  setDraggingId(null);
                }}
              >
                {cards.map((d) => (
                  <Paper
                    key={d.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggingId(d.id);
                      e.dataTransfer.setData('text/plain', d.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => setDraggingId(null)}
                    elevation={0}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor:
                        d.status === 'DONE'
                          ? '#F0FDF4'
                          : draggingId === d.id
                          ? `${col.color}10`
                          : 'background.paper',
                      '&:hover': { borderColor: col.color + '80', bgcolor: d.status === 'DONE' ? '#DCFCE7' : undefined }
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={600} sx={{ lineHeight: 1.3, mb: 0.5 }}>
                      {d.title}
                    </Typography>
                    {d.description && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.3 }} noWrap>
                        {d.description}
                      </Typography>
                    )}
                    <Typography variant="caption" sx={{ color: '#F59E0B', fontWeight: 600, display: 'block', mt: 0.5 }}>
                      {getDaysUntil(d.dueAt)} · {dayjs(d.dueAt).format('D MMM')}
                    </Typography>
                    {getTaskPercent(d) !== null && (
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'text.secondary', fontWeight: 600 }}>
                        Выполнено: {getTaskPercent(d)}%
                      </Typography>
                    )}
                    <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.5} sx={{ mt: 1 }}>
                      <Chip
                        label={priorityConfig[d.priority].label}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: '0.7rem',
                          bgcolor: priorityConfig[d.priority].color,
                          color: '#fff',
                          fontWeight: 600
                        }}
                      />
                      {d.category && (
                        <Chip label={d.category} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                      )}
                    </Stack>
                    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 1.5, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                      <FormControl size="small" sx={{ minWidth: 120 }}>
                        <Select
                          value={d.status}
                          onChange={(e) => handleStatusChange(d.id, e.target.value as DeadlineStatus)}
                          sx={{ fontSize: '0.75rem', height: 28 }}
                          variant="outlined"
                        >
                          <MenuItem value="TODO">К выполнению</MenuItem>
                          <MenuItem value="IN_PROGRESS">В работе</MenuItem>
                          <MenuItem value="DONE">Готово</MenuItem>
                        </Select>
                      </FormControl>
                      <Stack direction="row" spacing={0.25}>
                        <IconButton size="small" onClick={() => setViewing(d)} title="Просмотр">
                          <VisibilityIcon fontSize="small" />
                        </IconButton>
                        <IconButton size="small" onClick={() => openForEdit(d)} title="Редактировать">
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton size="small" color="error" onClick={() => deleteDeadline(d.id)} title="Удалить">
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
                {cards.length === 0 && (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                    Нет задач
                  </Typography>
                )}
              </Stack>
            </Paper>
          );
        })}
      </Box>

      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, flex: 1, minWidth: 120 }}>
          <Typography variant="body2" color="text.secondary">
            Всего задач
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ color: '#3B82F6' }}>
            {deadlines.length}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, flex: 1, minWidth: 120 }}>
          <Typography variant="body2" color="text.secondary">
            Активных
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ color: '#F59E0B' }}>
            {activeCount}
          </Typography>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, flex: 1, minWidth: 120 }}>
          <Typography variant="body2" color="text.secondary">
            Завершённых
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ color: '#22C55E' }}>
            {doneCount}
          </Typography>
        </Paper>
      </Stack>

      <Dialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 600 }}>{editing?.id ? 'Редактировать дедлайн' : 'Новый дедлайн'}</DialogTitle>
        {editing && (
          <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Предмет / курс"
              value={editing.subject}
              onChange={(e) => handleDialogChange('subject', e.target.value)}
              fullWidth
            />
            <TextField
              label="Название"
              value={editing.title}
              onChange={(e) => handleDialogChange('title', e.target.value)}
              fullWidth
            />
            <TextField
              type="datetime-local"
              label="Сдать до"
              InputLabelProps={{ shrink: true }}
              value={dayjs(editing.dueAt).format('YYYY-MM-DDTHH:mm')}
              onChange={(e) => handleDialogChange('dueAt', dayjs(e.target.value).toISOString())}
              fullWidth
            />
            <TextField
              select
              label="Категория"
              value={editing.category ?? 'Работа'}
              onChange={(e) => handleDialogChange('category', e.target.value as 'Работа' | 'Личное')}
              fullWidth
            >
              <MenuItem value="Работа">Работа</MenuItem>
              <MenuItem value="Личное">Личное</MenuItem>
            </TextField>
            <TextField
              select
              label="Приоритет"
              value={editing.priority}
              onChange={(e) => handleDialogChange('priority', e.target.value as Deadline['priority'])}
              fullWidth
            >
              <MenuItem value="LOW">Низкий</MenuItem>
              <MenuItem value="MEDIUM">Средний</MenuItem>
              <MenuItem value="HIGH">Высокий</MenuItem>
            </TextField>
            <TextField
              select
              label="Статус"
              value={editing.status}
              onChange={(e) => handleDialogChange('status', e.target.value as DeadlineStatus)}
              fullWidth
            >
              <MenuItem value="TODO">К выполнению</MenuItem>
              <MenuItem value="IN_PROGRESS">В работе</MenuItem>
              <MenuItem value="DONE">Готово</MenuItem>
            </TextField>
            <TextField
              multiline
              minRows={2}
              label="Описание"
              value={editing.description ?? ''}
              onChange={(e) => handleDialogChange('description', e.target.value)}
              fullWidth
            />
            <Box sx={{ mt: 1 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Подзадачи
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                <TextField
                  size="small"
                  label="Новая подзадача"
                  placeholder="Введите и нажмите Enter"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTaskToEditing();
                    }
                  }}
                  fullWidth
                />
                <Button variant="outlined" onClick={handleAddTaskToEditing} sx={{ whiteSpace: 'nowrap' }}>
                  Добавить
                </Button>
              </Stack>
              <Stack spacing={0.5}>
                {editingTasks.map((t) => (
                  <Stack key={t.id} direction="row" spacing={1} alignItems="center">
                    <TextField
                      size="small"
                      value={t.title}
                      onChange={(e) => handleEditTaskTitle(t.id, e.target.value)}
                      fullWidth
                      placeholder="Название подзадачи"
                      sx={{ '& .MuiInputBase-root': { fontSize: '0.875rem' } }}
                    />
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleRemoveTaskFromEditing(t.id)}
                      title="Удалить подзадачу"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
                {editingTasks.length === 0 && (
                  <Typography variant="caption" color="text.secondary">
                    Подзадач пока нет.
                  </Typography>
                )}
              </Stack>
            </Box>
          </DialogContent>
        )}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIsDialogOpen(false)}>Отмена</Button>
          <Button onClick={handleSave} variant="contained" sx={{ borderRadius: 2 }}>
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      {/* Просмотр дедлайна с чек-листом подзадач */}
      <Dialog open={!!viewing} onClose={() => setViewing(null)} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
        {viewing && (
          <>
            <DialogTitle sx={{ fontWeight: 600 }}>{viewing.title}</DialogTitle>
            <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="body2" color="text.secondary">
                Сдать до: {dayjs(viewing.dueAt).format('D MMMM YYYY HH:mm')}
              </Typography>
              {viewing.description && (
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                  {viewing.description}
                </Typography>
              )}
              <Box sx={{ mt: 1 }}>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  Подзадачи
                </Typography>
                {(() => {
                  const tasks: DeadlineTask[] = viewing.tasks ?? [];
                  const doneCount = tasks.filter((t) => t.done).length;
                  const total = tasks.length;
                  const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
                  return (
                    <>
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        Выполнено: {doneCount}/{total} ({percent}%)
                      </Typography>
                      <Stack spacing={0.5}>
                        {tasks.map((t) => (
                          <Stack key={t.id} direction="row" spacing={1} alignItems="center">
                            <IconButton
                              size="small"
                              onClick={() => handleToggleViewingTask(viewing.id, t.id)}
                              sx={{
                                border: '1px solid',
                                borderColor: 'divider',
                                borderRadius: '50%',
                                width: 24,
                                height: 24,
                                mr: 0.5,
                              }}
                            >
                              {t.done ? '✓' : ''}
                            </IconButton>
                            <Typography
                              variant="body2"
                              sx={{
                                textDecoration: t.done ? 'line-through' : 'none',
                                color: t.done ? 'text.secondary' : 'text.primary',
                              }}
                            >
                              {t.title}
                            </Typography>
                          </Stack>
                        ))}
                        {tasks.length === 0 && (
                          <Typography variant="caption" color="text.secondary">
                            Для этого дедлайна подзадачи пока не добавлены.
                          </Typography>
                        )}
                      </Stack>
                    </>
                  );
                })()}
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setViewing(null)}>Закрыть</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};
