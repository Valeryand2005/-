import React, { useMemo, useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Button,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  MenuItem,
  Autocomplete
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SchoolIcon from '@mui/icons-material/School';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
dayjs.locale('ru');
import { useFinances } from '../context/FinancesContext';
import { useStudents } from '../context/StudentsContext';
import { SalaryEntry, Expense } from '../types';
import { PieChart, Pie, Cell, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from 'recharts';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel({ children, value, index }: TabPanelProps) {
  return (
    <div role="tabpanel" hidden={value !== index}>
      {value === index && <Box sx={{ pt: 1 }}>{children}</Box>}
    </div>
  );
}

const formatMoney = (n: number) => `${n.toLocaleString('ru-RU')} ₽`;

const PAGE_SIZE = 7;

/** Первая буква с большой, остальное без изменений */
const capitalizeFirst = (s: string): string => {
  const t = s.trim();
  if (!t) return s;
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const INCOME_COLORS = ['#22C55E', '#3B82F6', '#8B5CF6', '#F59E0B', '#EC4899', '#14B8A6'];
const EXPENSE_COLORS = ['#EF4444', '#F97316', '#EAB308', '#84CC16', '#06B6D4', '#6366F1'];

export const FinancesPage: React.FC = () => {
  const { students } = useStudents();
  const { salaryEntries, addSalary, updateSalary, deleteSalary, expenses, addExpense, updateExpense, deleteExpense } = useFinances();
  const [tabValue, setTabValue] = useState(0);
  const [selectedMonth, setSelectedMonth] = useState(() => dayjs().format('YYYY-MM'));
  const [salaryDialogOpen, setSalaryDialogOpen] = useState(false);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<SalaryEntry | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [newSalary, setNewSalary] = useState({
    date: dayjs().format('YYYY-MM-DD'),
    amount: 0,
    source: ''
  });
  const [newExpense, setNewExpense] = useState({
    date: dayjs().format('YYYY-MM-DD'),
    amount: 0,
    description: ''
  });
  const [expenseListPage, setExpenseListPage] = useState(0);
  const [salaryListPage, setSalaryListPage] = useState(0);

  const tutoringPayments = useMemo(() => {
    const items: { id: string; date: string; amount: number; studentName: string }[] = [];
    students.forEach((s) => {
      s.payments
        .filter((p) => p.status === 'PAID')
        .forEach((p) => {
          items.push({
            id: p.id,
            date: p.date,
            amount: p.amount,
            studentName: s.name
          });
        });
    });
    return items.sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf());
  }, [students]);

  const monthStart = dayjs(selectedMonth + '-01').startOf('month');
  const monthEnd = dayjs(selectedMonth + '-01').endOf('month');

  /** Выбранная неделя (пн–вс) для блока «Краткая сводка за неделю» */
  const [selectedWeekStart, setSelectedWeekStart] = useState(() => {
    const d = dayjs();
    const monday = d.subtract((d.day() + 6) % 7, 'day').startOf('day');
    return monday.format('YYYY-MM-DD');
  });
  const selectedWeekStartDate = dayjs(selectedWeekStart).startOf('day');
  const selectedWeekEndDate = selectedWeekStartDate.add(6, 'day');

  const monthTutoringPayments = useMemo(() => {
    return tutoringPayments.filter((p) => {
      const d = dayjs(p.date);
      return (d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'));
    });
  }, [tutoringPayments, monthStart, monthEnd]);

  const monthSalaryEntries = useMemo(() => {
    return salaryEntries.filter((e) => {
      const d = dayjs(e.date);
      return (d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'));
    });
  }, [salaryEntries, monthStart, monthEnd]);

  const monthExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const d = dayjs(e.date);
      return (d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'));
    });
  }, [expenses, monthStart, monthEnd]);

  const monthExpensesByCategory = useMemo(() => {
    const map = new Map<string, number>();
    monthExpenses.forEach((e) => {
      const key = e.description || 'Прочее';
      map.set(key, (map.get(key) || 0) + e.amount);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  /** Уникальные наименования трат по всем записям (для выбора из списка), от новых к старым */
  const uniqueExpenseDescriptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    [...expenses]
      .sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf())
      .forEach((e) => {
        const d = (e.description || '').trim();
        if (d && !seen.has(d)) {
          seen.add(d);
          list.push(d);
        }
      });
    return list;
  }, [expenses]);

  /** Траты за месяц, отсортированные от ближайшего к самому давнему (сначала новые) */
  const sortedMonthExpenses = useMemo(
    () => [...monthExpenses].sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf()),
    [monthExpenses]
  );

  /** Зарплата за месяц, отсортированная от новых к старым */
  const sortedMonthSalaryEntries = useMemo(
    () => [...monthSalaryEntries].sort((a, b) => dayjs(b.date).valueOf() - dayjs(a.date).valueOf()),
    [monthSalaryEntries]
  );

  const expenseTotalPages = Math.max(1, Math.ceil(sortedMonthExpenses.length / PAGE_SIZE));
  const salaryTotalPages = Math.max(1, Math.ceil(sortedMonthSalaryEntries.length / PAGE_SIZE));
  const paginatedExpenses = sortedMonthExpenses.slice(
    expenseListPage * PAGE_SIZE,
    (expenseListPage + 1) * PAGE_SIZE
  );
  const paginatedSalary = sortedMonthSalaryEntries.slice(
    salaryListPage * PAGE_SIZE,
    (salaryListPage + 1) * PAGE_SIZE
  );

  useEffect(() => {
    setExpenseListPage(0);
    setSalaryListPage(0);
  }, [selectedMonth]);

  const monthSalaryBySource = useMemo(() => {
    const map = new Map<string, number>();
    salaryEntries.forEach((e) => {
      const d = dayjs(e.date);
      if ((d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'))) {
        map.set(e.source || 'Другое', (map.get(e.source || 'Другое') || 0) + e.amount);
      }
    });
    return Array.from(map.entries());
  }, [salaryEntries, monthStart, monthEnd]);

  /** Доходы и расходы за выбранную неделю (пн–вс) */
  const selectedWeekIncome = useMemo(() => {
    const start = selectedWeekStartDate.startOf('day');
    const end = selectedWeekEndDate.endOf('day');
    const tutoring = tutoringPayments.filter((p) => {
      const d = dayjs(p.date);
      return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
    });
    const salary = salaryEntries.filter((e) => {
      const d = dayjs(e.date);
      return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
    });
    const tutoringSum = tutoring.reduce((s, p) => s + p.amount, 0);
    const salarySum = salary.reduce((s, e) => s + e.amount, 0);
    return { tutoring: tutoringSum, salary: salarySum, total: tutoringSum + salarySum };
  }, [tutoringPayments, salaryEntries, selectedWeekStartDate, selectedWeekEndDate]);

  const selectedWeekExpenses = useMemo(() => {
    const start = selectedWeekStartDate.startOf('day');
    const end = selectedWeekEndDate.endOf('day');
    return expenses.filter((e) => {
      const d = dayjs(e.date);
      return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
    });
  }, [expenses, selectedWeekStartDate, selectedWeekEndDate]);
  const selectedWeekExpensesTotal = selectedWeekExpenses.reduce((s, e) => s + e.amount, 0);
  const selectedWeekExpensesByCategory = useMemo(() => {
    const map = new Map<string, number>();
    selectedWeekExpenses.forEach((e) => {
      const key = e.description || 'Прочее';
      map.set(key, (map.get(key) || 0) + e.amount);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [selectedWeekExpenses]);

  const monthIncome = useMemo(() => {
    const tutoring = tutoringPayments.filter((p) => {
      const d = dayjs(p.date);
      return (d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'));
    });
    const salary = salaryEntries.filter((e) => {
      const d = dayjs(e.date);
      return (d.isAfter(monthStart) || d.isSame(monthStart, 'day')) && (d.isBefore(monthEnd) || d.isSame(monthEnd, 'day'));
    });
    return {
      tutoring: tutoring.reduce((s, p) => s + p.amount, 0),
      salary: salary.reduce((s, e) => s + e.amount, 0),
      total: 0
    };
  }, [tutoringPayments, salaryEntries, monthStart, monthEnd]);

  monthIncome.total = monthIncome.tutoring + monthIncome.salary;

  /** Остаток на начало выбранного месяца = сумма (доход − расход) по всем месяцам до выбранного */
  const carryOverBalance = useMemo(() => {
    const monthsSet = new Set<string>();
    tutoringPayments.forEach((p) => monthsSet.add(dayjs(p.date).format('YYYY-MM')));
    salaryEntries.forEach((e) => monthsSet.add(dayjs(e.date).format('YYYY-MM')));
    expenses.forEach((e) => monthsSet.add(dayjs(e.date).format('YYYY-MM')));
    const monthsBefore = Array.from(monthsSet).filter((m) => m < selectedMonth).sort();
    let total = 0;
    monthsBefore.forEach((monthKey) => {
      const start = dayjs(monthKey + '-01').startOf('month');
      const end = dayjs(monthKey + '-01').endOf('month');
      const tutoring = tutoringPayments
        .filter((p) => {
          const d = dayjs(p.date);
          return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
        })
        .reduce((s, p) => s + p.amount, 0);
      const salary = salaryEntries
        .filter((e) => {
          const d = dayjs(e.date);
          return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
        })
        .reduce((s, e) => s + e.amount, 0);
      const expense = expenses
        .filter((e) => {
          const d = dayjs(e.date);
          return (d.isAfter(start) || d.isSame(start, 'day')) && (d.isBefore(end) || d.isSame(end, 'day'));
        })
        .reduce((s, e) => s + e.amount, 0);
      total += tutoring + salary - expense;
    });
    return total;
  }, [selectedMonth, tutoringPayments, salaryEntries, expenses]);

  const incomePieData = useMemo(() => {
    const data: { name: string; value: number }[] = [];
    if (monthIncome.tutoring > 0) data.push({ name: 'Репетиторство', value: monthIncome.tutoring });
    monthSalaryBySource.forEach(([name, value]) => {
      if (value > 0) data.push({ name, value });
    });
    return data;
  }, [monthIncome.tutoring, monthSalaryBySource]);

  const expensePieData = useMemo(() => {
    const top5 = monthExpensesByCategory.slice(0, 5);
    const rest = monthExpensesByCategory.slice(5);
    const restSum = rest.reduce((s, [, v]) => s + v, 0);
    const data: { name: string; value: number }[] = top5.map(([name, value]) => ({ name, value }));
    if (restSum > 0) data.push({ name: 'Прочее', value: restSum });
    return data;
  }, [monthExpensesByCategory]);

  const tutoringPieData = useMemo(() => {
    const map = new Map<string, number>();
    monthTutoringPayments.forEach((p) => {
      map.set(p.studentName, (map.get(p.studentName) || 0) + p.amount);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [monthTutoringPayments]);

  const monthExpensesTotal = monthExpenses.reduce((s, e) => s + e.amount, 0);
  const monthBalanceEnd = carryOverBalance + monthIncome.total - monthExpensesTotal;

  const handleSaveSalary = () => {
    if (!newSalary.source.trim() || newSalary.amount <= 0) return;
    if (editingSalary) {
      updateSalary(editingSalary.id, {
        date: dayjs(newSalary.date).toISOString(),
        amount: newSalary.amount,
        source: newSalary.source.trim()
      });
      setEditingSalary(null);
    } else {
      addSalary({
        ...newSalary,
        date: dayjs(newSalary.date).toISOString()
      });
    }
    setNewSalary({ date: dayjs().format('YYYY-MM-DD'), amount: 0, source: '' });
    setSalaryDialogOpen(false);
  };

  const handleSaveExpense = () => {
    const description = capitalizeFirst(newExpense.description);
    if (!description || newExpense.amount <= 0) return;
    if (editingExpense) {
      updateExpense(editingExpense.id, {
        date: dayjs(newExpense.date).toISOString(),
        amount: newExpense.amount,
        description
      });
      setEditingExpense(null);
    } else {
      addExpense({
        date: dayjs(newExpense.date).toISOString(),
        amount: newExpense.amount,
        description
      });
    }
    setNewExpense({ date: dayjs().format('YYYY-MM-DD'), amount: 0, description: '' });
    setExpenseDialogOpen(false);
  };

  const openEditSalary = (entry: SalaryEntry) => {
    setEditingSalary(entry);
    setNewSalary({
      date: dayjs(entry.date).format('YYYY-MM-DD'),
      amount: entry.amount,
      source: entry.source
    });
    setSalaryDialogOpen(true);
  };

  const openEditExpense = (entry: Expense) => {
    setEditingExpense(entry);
    setNewExpense({
      date: dayjs(entry.date).format('YYYY-MM-DD'),
      amount: entry.amount,
      description: entry.description
    });
    setExpenseDialogOpen(true);
  };

  const closeSalaryDialog = () => {
    setSalaryDialogOpen(false);
    setEditingSalary(null);
    setNewSalary({ date: dayjs().format('YYYY-MM-DD'), amount: 0, source: '' });
  };

  const closeExpenseDialog = () => {
    setExpenseDialogOpen(false);
    setEditingExpense(null);
    setNewExpense({ date: dayjs().format('YYYY-MM-DD'), amount: 0, description: '' });
  };

  const monthOptions = (() => {
    const start = dayjs().subtract(2, 'year').startOf('month');
    const end = dayjs().add(1, 'month');
    const list: { value: string; label: string }[] = [];
    let d = start;
    while (d.isBefore(end) || d.isSame(end, 'month')) {
      list.push({ value: d.format('YYYY-MM'), label: d.format('MMMM YYYY') });
      d = d.add(1, 'month');
    }
    return list.reverse();
  })();

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2} sx={{ mb: 1 }}>
        <Box>
          <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
            Финансы
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Оплата за репетиторство, зарплата из других источников и учёт трат.
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" spacing={1}>
          <IconButton
            size="small"
            onClick={() =>
              setSelectedMonth((prev) =>
                dayjs(prev + '-01')
                  .subtract(1, 'month')
                  .format('YYYY-MM')
              )
            }
          >
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="subtitle1" fontWeight={600}>
            {monthStart.format('MMMM YYYY')}
          </Typography>
          <IconButton
            size="small"
            onClick={() =>
              setSelectedMonth((prev) =>
                dayjs(prev + '-01')
                  .add(1, 'month')
                  .format('YYYY-MM')
              )
            }
          >
            <ChevronRightIcon />
          </IconButton>
        </Stack>
      </Stack>

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 2 }}>
        <Paper sx={{ p: 2, flex: 1, minWidth: 280 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.5}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom sx={{ mb: 0 }}>
              Краткая сводка за неделю
            </Typography>
            <Stack direction="row" alignItems="center" spacing={0}>
              <IconButton
                size="small"
                onClick={() =>
                  setSelectedWeekStart(selectedWeekStartDate.subtract(1, 'week').format('YYYY-MM-DD'))
                }
              >
                <ChevronLeftIcon fontSize="small" />
              </IconButton>
              <Typography variant="body2" fontWeight={600} sx={{ minWidth: 140, textAlign: 'center' }}>
                {selectedWeekStartDate.format('D MMM')} – {selectedWeekEndDate.format('D MMM YYYY')}
              </Typography>
              <IconButton
                size="small"
                onClick={() =>
                  setSelectedWeekStart(selectedWeekStartDate.add(1, 'week').format('YYYY-MM-DD'))
                }
              >
                <ChevronRightIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
          <Stack spacing={1} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Доход: <strong>{formatMoney(selectedWeekIncome.total)}</strong>
              {selectedWeekIncome.tutoring > 0 && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  (репетиторство: {formatMoney(selectedWeekIncome.tutoring)})
                </Typography>
              )}
              {selectedWeekIncome.salary > 0 && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  (другое: {formatMoney(selectedWeekIncome.salary)})
                </Typography>
              )}
            </Typography>
            <Typography variant="body2">
              Расходы: <strong>{formatMoney(selectedWeekExpensesTotal)}</strong>
            </Typography>
            <Typography variant="body2">
              Итого: <strong>{formatMoney(selectedWeekIncome.total - selectedWeekExpensesTotal)}</strong>
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
              Топ-3 трат:
            </Typography>
            {selectedWeekExpensesByCategory.slice(0, 3).map(([cat, sum]) => (
              <Typography key={cat} variant="caption" display="block" sx={{ pl: 1 }}>
                {cat}: {formatMoney(sum)}
              </Typography>
            ))}
            {selectedWeekExpensesByCategory.length === 0 && (
              <Typography variant="caption" color="text.secondary">
                Нет трат за эту неделю
              </Typography>
            )}
          </Stack>
        </Paper>

        <Paper sx={{ p: 2, flex: 1, minWidth: 280 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>
            Краткая сводка за {monthStart.format('MMMM YYYY')}
          </Typography>
          <Stack spacing={1} sx={{ mt: 1 }}>
            <Typography variant="body2">
              Остаток на начало месяца: <strong>{formatMoney(carryOverBalance)}</strong>
            </Typography>
            <Typography variant="body2">
              Доход: <strong>{formatMoney(monthIncome.total)}</strong>
              {monthIncome.tutoring > 0 && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  (репетиторство: {formatMoney(monthIncome.tutoring)})
                </Typography>
              )}
              {monthIncome.salary > 0 && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  (другое: {formatMoney(monthIncome.salary)})
                </Typography>
              )}
            </Typography>
            <Typography variant="body2">
              Расходы: <strong>{formatMoney(monthExpensesTotal)}</strong>
            </Typography>
            <Typography variant="body2">
              Итого за месяц: <strong>{formatMoney(monthIncome.total - monthExpensesTotal)}</strong>
            </Typography>
            <Typography variant="body2" sx={{ color: monthBalanceEnd >= 0 ? 'success.main' : 'error.main', fontWeight: 600 }}>
              Баланс на конец месяца (с учётом переноса): <strong>{formatMoney(monthBalanceEnd)}</strong>
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
              Топ-3 трат:
            </Typography>
            {monthExpensesByCategory.slice(0, 3).map(([cat, sum]) => (
              <Typography key={cat} variant="caption" display="block" sx={{ pl: 1 }}>
                {cat}: {formatMoney(sum)}
              </Typography>
            ))}
            {monthExpensesByCategory.length === 0 && (
              <Typography variant="caption" color="text.secondary">
                Нет трат за месяц
              </Typography>
            )}
          </Stack>
        </Paper>
      </Box>

      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mt: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Таблицы и графики
        </Typography>
        <Button
          component={Link}
          to="/finances-compare"
          startIcon={<CompareArrowsIcon />}
          variant="outlined"
          size="small"
          sx={{ borderRadius: 2, textTransform: 'none' }}
        >
          Сравнение по месяцам
        </Button>
      </Stack>
      <Paper sx={{ overflow: 'hidden' }}>
        <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)}>
          <Tab icon={<SchoolIcon />} iconPosition="start" label="Репетиторство" />
          <Tab icon={<AccountBalanceIcon />} iconPosition="start" label="Зарплата" />
          <Tab icon={<ShoppingCartIcon />} iconPosition="start" label="Траты" />
        </Tabs>

        <TabPanel value={tabValue} index={0}>
          <Box sx={{ px: 2, pt: 1, pb: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 0%', minWidth: 280, minHeight: 0 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Оплата за репетиторство за {monthStart.format('MMMM YYYY')}.
                </Typography>
                <Typography variant="body2" fontWeight={600}>
                  Итого: {formatMoney(monthTutoringPayments.reduce((s, p) => s + p.amount, 0))}
                </Typography>
              </Stack>
              <TableContainer sx={{ mt: 0 }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Дата</TableCell>
                      <TableCell>Ученик</TableCell>
                      <TableCell align="right">Сумма</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {monthTutoringPayments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} align="center" sx={{ color: 'text.secondary' }}>
                          Нет оплаченных занятий за выбранный месяц
                        </TableCell>
                      </TableRow>
                    ) : (
                      monthTutoringPayments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{dayjs(p.date).format('DD.MM.YYYY')}</TableCell>
                          <TableCell>{p.studentName}</TableCell>
                          <TableCell align="right">{formatMoney(p.amount)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
            <Paper sx={{ p: 2, flex: '1 1 0%', minWidth: 320, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                {`От кого сколько пришло за ${monthStart.format('MMMM YYYY')} (%)`}
              </Typography>
              {tutoringPieData.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                  Нет оплат за репетиторство за выбранный месяц
                </Typography>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <PieChart>
                    <Pie
                      data={tutoringPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {tutoringPieData.map((_, i) => (
                        <Cell key={i} fill={INCOME_COLORS[i % INCOME_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip formatter={(value: number) => [formatMoney(value), 'Сумма']} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Paper>
          </Box>
        </TabPanel>

        <TabPanel value={tabValue} index={1}>
          <Box sx={{ px: 2, pt: 1, pb: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 0%', minWidth: 280, minHeight: 0 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Зарплата за {monthStart.format('MMMM YYYY')}.
              </Typography>
              <Button
                startIcon={<AddIcon />}
                onClick={() => {
                  setEditingSalary(null);
                  setNewSalary({ date: dayjs().format('YYYY-MM-DD'), amount: 0, source: '' });
                  setSalaryDialogOpen(true);
                }}
                variant="outlined"
                size="small"
                sx={{ mb: 2 }}
              >
                Добавить зарплату
              </Button>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Дата</TableCell>
                      <TableCell>Источник</TableCell>
                      <TableCell align="right">Сумма</TableCell>
                      <TableCell align="right" width={100} />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortedMonthSalaryEntries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ color: 'text.secondary' }}>
                          Нет записей о зарплате за выбранный месяц
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedSalary.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell>{dayjs(e.date).format('DD.MM.YYYY')}</TableCell>
                          <TableCell>{e.source}</TableCell>
                          <TableCell align="right">{formatMoney(e.amount)}</TableCell>
                          <TableCell align="right">
                            <Tooltip title="Редактировать">
                              <IconButton size="small" onClick={() => openEditSalary(e)}>
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Удалить">
                              <IconButton size="small" color="error" onClick={() => deleteSalary(e.id)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              {sortedMonthSalaryEntries.length > PAGE_SIZE && (
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }}>
                  <IconButton
                    size="small"
                    onClick={() => setSalaryListPage((p) => Math.max(0, p - 1))}
                    disabled={salaryListPage === 0}
                  >
                    <ChevronLeftIcon />
                  </IconButton>
                  <Typography variant="body2" color="text.secondary">
                    {salaryListPage + 1} / {salaryTotalPages} (по {PAGE_SIZE})
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => setSalaryListPage((p) => Math.min(salaryTotalPages - 1, p + 1))}
                    disabled={salaryListPage >= salaryTotalPages - 1}
                  >
                    <ChevronRightIcon />
                  </IconButton>
                </Stack>
              )}
            </Box>
            <Paper sx={{ p: 2, flex: '1 1 0%', minWidth: 320, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                {`Доходы за ${monthStart.format('MMMM YYYY')} — откуда деньги (%)`}
              </Typography>
              {incomePieData.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                  Нет доходов за месяц
                </Typography>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <PieChart>
                    <Pie
                      data={incomePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {incomePieData.map((_, i) => (
                        <Cell key={i} fill={INCOME_COLORS[i % INCOME_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip formatter={(value: number) => [formatMoney(value), 'Сумма']} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Paper>
          </Box>
        </TabPanel>

        <TabPanel value={tabValue} index={2}>
          <Box sx={{ px: 2, pt: 1, pb: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 0%', minWidth: 280, minHeight: 0 }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                Траты за {monthStart.format('MMMM YYYY')}.
              </Typography>
              <Button
                startIcon={<AddIcon />}
                onClick={() => {
                  setEditingExpense(null);
                  setNewExpense({ date: dayjs().format('YYYY-MM-DD'), amount: 0, description: '' });
                  setExpenseDialogOpen(true);
                }}
                variant="outlined"
                size="small"
                color="error"
                sx={{ mb: 2 }}
              >
                Добавить трату
              </Button>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Дата</TableCell>
                      <TableCell>На что</TableCell>
                      <TableCell align="right">Сумма</TableCell>
                      <TableCell align="right" width={100} />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sortedMonthExpenses.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ color: 'text.secondary' }}>
                          Нет трат за выбранный месяц
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedExpenses.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell>{dayjs(e.date).format('DD.MM.YYYY')}</TableCell>
                          <TableCell>{e.description}</TableCell>
                          <TableCell align="right">{formatMoney(e.amount)}</TableCell>
                          <TableCell align="right">
                            <Tooltip title="Редактировать">
                              <IconButton size="small" onClick={() => openEditExpense(e)}>
                                <EditIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Удалить">
                              <IconButton size="small" color="error" onClick={() => deleteExpense(e.id)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
              {sortedMonthExpenses.length > PAGE_SIZE && (
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }}>
                  <IconButton
                    size="small"
                    onClick={() => setExpenseListPage((p) => Math.max(0, p - 1))}
                    disabled={expenseListPage === 0}
                  >
                    <ChevronLeftIcon />
                  </IconButton>
                  <Typography variant="body2" color="text.secondary">
                    {expenseListPage + 1} / {expenseTotalPages} (по {PAGE_SIZE})
                  </Typography>
                  <IconButton
                    size="small"
                    onClick={() => setExpenseListPage((p) => Math.min(expenseTotalPages - 1, p + 1))}
                    disabled={expenseListPage >= expenseTotalPages - 1}
                  >
                    <ChevronRightIcon />
                  </IconButton>
                </Stack>
              )}
            </Box>
            <Paper sx={{ p: 2, flex: '1 1 0%', minWidth: 320, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                {`Расходы за ${monthStart.format('MMMM YYYY')} — топ-5 категорий и прочее (%)`}
              </Typography>
              {expensePieData.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                  Нет трат за месяц
                </Typography>
              ) : (
                <ResponsiveContainer width="100%" height={340}>
                  <PieChart>
                    <Pie
                      data={expensePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {expensePieData.map((_, i) => (
                        <Cell key={i} fill={EXPENSE_COLORS[i % EXPENSE_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip formatter={(value: number) => [formatMoney(value), 'Сумма']} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </Paper>
          </Box>
        </TabPanel>
      </Paper>

      <Dialog open={salaryDialogOpen} onClose={closeSalaryDialog} fullWidth maxWidth="xs">
        <DialogTitle>{editingSalary ? 'Редактировать запись о зарплате' : 'Добавить зарплату'}</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Источник"
            placeholder="Например: Основная работа, Фриланс"
            value={newSalary.source}
            onChange={(e) => setNewSalary((p) => ({ ...p, source: e.target.value }))}
            fullWidth
          />
          <TextField
            type="date"
            label="Дата"
            InputLabelProps={{ shrink: true }}
            value={newSalary.date}
            onChange={(e) => setNewSalary((p) => ({ ...p, date: e.target.value }))}
            fullWidth
          />
          <TextField
            type="number"
            label="Сумма (₽)"
            value={newSalary.amount || ''}
            onChange={(e) =>
              setNewSalary((p) => ({ ...p, amount: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
            inputProps={{ min: 0 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeSalaryDialog}>Отмена</Button>
          <Button onClick={handleSaveSalary} variant="contained">
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={expenseDialogOpen} onClose={closeExpenseDialog} fullWidth maxWidth="xs">
        <DialogTitle>{editingExpense ? 'Редактировать трату' : 'Добавить трату'}</DialogTitle>
        <DialogContent sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Autocomplete
            freeSolo
            options={uniqueExpenseDescriptions}
            inputValue={newExpense.description}
            onInputChange={(_, value) => setNewExpense((p) => ({ ...p, description: value ?? '' }))}
            onChange={(_, value) => setNewExpense((p) => ({ ...p, description: typeof value === 'string' ? value : value ?? '' }))}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Наименование траты"
                placeholder="Выберите из списка или введите новое"
              />
            )}
          />
          <TextField
            type="date"
            label="Дата"
            InputLabelProps={{ shrink: true }}
            value={newExpense.date}
            onChange={(e) => setNewExpense((p) => ({ ...p, date: e.target.value }))}
            fullWidth
          />
          <TextField
            type="number"
            label="Сумма (₽)"
            value={newExpense.amount || ''}
            onChange={(e) =>
              setNewExpense((p) => ({ ...p, amount: parseInt(e.target.value, 10) || 0 }))
            }
            fullWidth
            inputProps={{ min: 0 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeExpenseDialog}>Отмена</Button>
          <Button onClick={handleSaveExpense} variant="contained" color="error">
            Сохранить
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};





