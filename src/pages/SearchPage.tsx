import React, { useMemo, useState } from 'react';
import {
  Box,
  Paper,
  TextField,
  Typography,
  InputAdornment,
  ToggleButtonGroup,
  ToggleButton,
  List,
  ListItem,
  ListItemText,
  ListItemIcon
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import AssignmentIcon from '@mui/icons-material/Assignment';
import SchoolIcon from '@mui/icons-material/School';
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import dayjs from 'dayjs';
import { useEvents } from '../context/EventsContext';
import { useDeadlines } from '../context/DeadlinesContext';
import { useStudents } from '../context/StudentsContext';
import { useSports } from '../context/SportsContext';
import { useFinances } from '../context/FinancesContext';
import { EventType } from '../types';

type FilterKey = 'all' | 'events' | 'deadlines' | 'students' | 'finances' | 'sport';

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

export const SearchPage: React.FC = () => {
  const { events } = useEvents();
  const { students } = useStudents();
  const { deadlines } = useDeadlines();
  const { sessions } = useSports();
  const { salaryEntries, expenses } = useFinances();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const q = query.toLowerCase().trim();

  const filteredEvents = useMemo(
    () =>
      events.filter(
        (e) =>
          !q ||
          e.title.toLowerCase().includes(q) ||
          (e.comment && e.comment.toLowerCase().includes(q)) ||
          typeLabels[e.type].toLowerCase().includes(q)
      ),
    [q, events]
  );

  const filteredDeadlines = useMemo(
    () =>
      deadlines.filter(
        (d) =>
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.subject.toLowerCase().includes(q) ||
          (d.description && d.description.toLowerCase().includes(q))
      ),
    [q, deadlines]
  );

  const filteredStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.contacts.toLowerCase().includes(q) ||
          (s.notes && s.notes.toLowerCase().includes(q)) ||
          s.tariff.toLowerCase().includes(q)
      ),
    [q, students]
  );

  const filteredFinances = useMemo(() => {
    const salary = q
      ? salaryEntries.filter((s) => s.source.toLowerCase().includes(q))
      : salaryEntries;
    const exp = q
      ? expenses.filter((e) => e.description.toLowerCase().includes(q))
      : expenses;
    return { salary, expenses: exp };
  }, [q, salaryEntries, expenses]);

  const filteredSport = useMemo(
    () =>
      sessions.filter(
        (s) =>
          !q ||
          s.title.toLowerCase().includes(q)
      ),
    [q, sessions]
  );

  const hasFinanceResults =
    filteredFinances.salary.length > 0 || filteredFinances.expenses.length > 0;

  const totalCount =
    filteredEvents.length +
    filteredDeadlines.length +
    filteredStudents.length +
    filteredFinances.salary.length +
    filteredFinances.expenses.length +
    filteredSport.length;

  const handleFilterChange = (_: React.MouseEvent<HTMLElement>, value: FilterKey | null) => {
    if (value) setFilter(value);
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
        Поиск
      </Typography>
      <Typography variant="subtitle1" gutterBottom color="text.secondary">
        Найдите занятия, дедлайны, учеников и другую информацию
      </Typography>

      <Paper sx={{ p: 2, mb: 2, borderRadius: 3 }}>
        <TextField
          fullWidth
          placeholder="Начните вводить для поиска..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          size="medium"
          sx={{
            mb: 2,
            '& .MuiOutlinedInput-root': {
              borderRadius: 2,
              backgroundColor: 'background.paper'
            }
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            )
          }}
        />
        <ToggleButtonGroup
          value={filter}
          exclusive
          onChange={handleFilterChange}
          sx={{
            flexWrap: 'wrap',
            gap: 0.5,
            '& .MuiToggleButton-root': {
              textTransform: 'none',
              borderRadius: 2,
              fontWeight: 600,
              '&.Mui-selected': {
                backgroundColor: '#3B82F6',
                color: '#fff',
                '&:hover': {
                  backgroundColor: '#2563EB',
                  color: '#fff'
                }
              }
            }
          }}
        >
          <ToggleButton value="all">
            <SearchIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Все
          </ToggleButton>
          <ToggleButton value="events">
            <CalendarMonthIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Занятия ({filteredEvents.length})
          </ToggleButton>
          <ToggleButton value="deadlines">
            <AssignmentIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Дедлайны ({filteredDeadlines.length})
          </ToggleButton>
          <ToggleButton value="students">
            <SchoolIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Ученики ({filteredStudents.length})
          </ToggleButton>
          <ToggleButton value="finances">
            <AccountBalanceWalletIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Финансы ({filteredFinances.salary.length + filteredFinances.expenses.length})
          </ToggleButton>
          <ToggleButton value="sport">
            <FitnessCenterIcon sx={{ mr: 0.5, fontSize: 18 }} />
            Спорт ({filteredSport.length})
          </ToggleButton>
        </ToggleButtonGroup>
      </Paper>

      <Paper sx={{ p: 2, borderRadius: 3 }}>
        {((filter === 'all' && filteredEvents.length > 0) || filter === 'events') ? (
          <>
            {filter === 'all' && (
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Занятия
              </Typography>
            )}
            {filteredEvents.length > 0 && (
              <List dense sx={{ mb: filter === 'all' ? 2 : 0 }}>
                {filteredEvents.map((e) => (
                  <ListItem key={e.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <CalendarMonthIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={e.title}
                      secondary={`${typeLabels[e.type]} • ${dayjs(e.start).format('DD.MM HH:mm')}`}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </>
        ) : null}

        {(filter === 'all' && filteredDeadlines.length > 0) || filter === 'deadlines' ? (
          <>
            {filter === 'all' && filteredDeadlines.length > 0 && (
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Дедлайны
              </Typography>
            )}
            {filteredDeadlines.length > 0 && (
              <List dense sx={{ mb: filter === 'all' ? 2 : 0 }}>
                {filteredDeadlines.map((d) => (
                  <ListItem key={d.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <AssignmentIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={d.title}
                      secondary={`${d.subject} • до ${dayjs(d.dueAt).format('DD.MM HH:mm')}`}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </>
        ) : null}

        {((filter === 'all' && filteredStudents.length > 0) || filter === 'students') ? (
          <>
            {filter === 'all' && filteredStudents.length > 0 && (
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Ученики
              </Typography>
            )}
            {filteredStudents.length > 0 && (
              <List dense sx={{ mb: filter === 'all' ? 2 : 0 }}>
                {filteredStudents.map((s) => (
                  <ListItem key={s.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <SchoolIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={s.name}
                      secondary={s.contacts}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </>
        ) : null}

        {((filter === 'all' && hasFinanceResults) || filter === 'finances') &&
          (filter === 'all' ? hasFinanceResults : true) &&
          (filter === 'finances' || hasFinanceResults) && (
            <>
              {filter === 'all' && hasFinanceResults && (
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                  Финансы
                </Typography>
              )}
              <List dense sx={{ mb: filter === 'all' ? 2 : 0 }}>
                {filteredFinances.salary.map((s) => (
                  <ListItem key={s.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <AccountBalanceWalletIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={`${s.source} — ${s.amount.toLocaleString('ru-RU')} ₽`}
                      secondary={dayjs(s.date).format('DD.MM.YYYY')}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
                {filteredFinances.expenses.map((e) => (
                  <ListItem key={e.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <AccountBalanceWalletIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={`${e.description} — ${e.amount.toLocaleString('ru-RU')} ₽`}
                      secondary={dayjs(e.date).format('DD.MM.YYYY')}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
              </List>
            </>
          )}

        {((filter === 'all' && filteredSport.length > 0) || filter === 'sport') ? (
          <>
            {filter === 'all' && (
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Спорт
              </Typography>
            )}
            {filteredSport.length > 0 && (
              <List dense>
                {filteredSport.map((s) => (
                  <ListItem key={s.id} sx={{ borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <FitnessCenterIcon fontSize="small" color="action" />
                    </ListItemIcon>
                    <ListItemText
                      primary={s.title}
                      secondary={`${dayjs(s.date).format('DD.MM.YYYY')} • ${s.durationHours} ч • ${s.attended === true ? 'Посещено' : s.attended === false ? 'Не посещено' : 'Не отмечено'}`}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </>
        ) : null}

        {((filter === 'all' && totalCount === 0) ||
          (filter === 'events' && filteredEvents.length === 0) ||
          (filter === 'deadlines' && filteredDeadlines.length === 0) ||
          (filter === 'students' && filteredStudents.length === 0) ||
          (filter === 'finances' && !hasFinanceResults) ||
          (filter === 'sport' && filteredSport.length === 0)) && (
          <Typography variant="body2" color="text.secondary">
            Ничего не найдено.
          </Typography>
        )}
      </Paper>
    </Box>
  );
};
