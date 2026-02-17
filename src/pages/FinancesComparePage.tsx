import React, { useMemo, useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButtonGroup,
  ToggleButton
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
dayjs.locale('ru');
import { useFinances } from '../context/FinancesContext';
import { useStudents } from '../context/StudentsContext';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

const formatMoney = (n: number) => `${n.toLocaleString('ru-RU')} ₽`;

type PeriodKey = '3' | '6' | '12';

const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: '3', label: 'Последние 3 месяца' },
  { value: '6', label: 'Последние 6 месяцев' },
  { value: '12', label: 'Последние 12 месяцев' }
];

const INCOME_COLOR = '#22C55E';
const EXPENSE_COLOR = '#EF4444';

export const FinancesComparePage: React.FC = () => {
  const { salaryEntries, expenses } = useFinances();
  const { students } = useStudents();
  const [period, setPeriod] = useState<PeriodKey>('6');

  const tutoringPayments = useMemo(() => {
    const items: { date: string; amount: number }[] = [];
    students.forEach((s) => {
      s.payments
        .filter((p) => p.status === 'PAID')
        .forEach((p) => {
          items.push({ date: p.date, amount: p.amount });
        });
    });
    return items;
  }, [students]);

  /** Список месяцев для сравнения (от новых к старым) */
  const monthsList = useMemo(() => {
    const n = parseInt(period, 10);
    const list: string[] = [];
    let d = dayjs().endOf('month');
    for (let i = 0; i < n; i++) {
      list.push(d.format('YYYY-MM'));
      d = d.subtract(1, 'month');
    }
    return list;
  }, [period]);

  /** По каждому месяцу: доход (репетиторство + зарплата), расход, баланс */
  const monthlyData = useMemo(() => {
    return monthsList.map((monthKey) => {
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
      const income = tutoring + salary;
      const balance = income - expense;
      return {
        monthKey,
        monthLabel: dayjs(monthKey + '-01').format('MMM YYYY'),
        income,
        expense,
        balance,
        tutoring,
        salary
      };
    });
  }, [monthsList, tutoringPayments, salaryEntries, expenses]);

  /** Данные для графика (от старых к новым для оси X) */
  const chartData = useMemo(
    () => [...monthlyData].reverse().map((d) => ({
      month: d.monthLabel,
      Доход: d.income,
      Расход: d.expense,
      Баланс: d.balance
    })),
    [monthlyData]
  );

  /** Статистика */
  const stats = useMemo(() => {
    const totalIncome = monthlyData.reduce((s, d) => s + d.income, 0);
    const totalExpense = monthlyData.reduce((s, d) => s + d.expense, 0);
    const avgIncome = monthlyData.length ? Math.round(totalIncome / monthlyData.length) : 0;
    const avgExpense = monthlyData.length ? Math.round(totalExpense / monthlyData.length) : 0;
    const bestMonth = monthlyData.length
      ? monthlyData.reduce((best, d) => (d.balance > best.balance ? d : best), monthlyData[0])
      : null;
    const worstMonth = monthlyData.length
      ? monthlyData.reduce((worst, d) => (d.balance < worst.balance ? d : worst), monthlyData[0])
      : null;
    const firstBalance = monthlyData[monthlyData.length - 1]?.balance ?? 0;
    const lastBalance = monthlyData[0]?.balance ?? 0;
    const balanceTrend =
      firstBalance !== 0
        ? Math.round(((lastBalance - firstBalance) / Math.abs(firstBalance)) * 100)
        : (lastBalance > 0 ? 100 : lastBalance < 0 ? -100 : 0);
    const totalBalance = monthlyData.reduce((s, d) => s + d.balance, 0);
    return {
      avgIncome,
      avgExpense,
      bestMonth,
      worstMonth,
      balanceTrend,
      totalIncome,
      totalExpense,
      totalBalance
    };
  }, [monthlyData]);

  const changePercent = (idx: number) => {
    if (idx >= monthlyData.length - 1) return null;
    const prev = monthlyData[idx + 1];
    const curr = monthlyData[idx];
    const prevTotal = prev.income - prev.expense;
    if (prevTotal === 0) return curr.balance > 0 ? 100 : curr.balance < 0 ? -100 : 0;
    return Math.round(((curr.balance - prevTotal) / Math.abs(prevTotal)) * 100);
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Link to="/finances" style={{ display: 'flex', color: 'inherit' }}>
          <ArrowBackIcon sx={{ fontSize: 28 }} />
        </Link>
        <Box>
          <Typography variant="h4" fontWeight={600} color="text.primary">
            Сравнение финансов по месяцам
          </Typography>
          <Typography variant="subtitle1" color="text.secondary">
            Доходы, расходы и статистика в сравнении
          </Typography>
        </Box>
      </Stack>

      <Paper sx={{ p: 2, mb: 2, borderRadius: 3 }}>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={2}>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            Период:
          </Typography>
          <ToggleButtonGroup
            value={period}
            exclusive
            onChange={(_, v) => v && setPeriod(v)}
            size="small"
            sx={{ '& .MuiToggleButton-root': { textTransform: 'none' } }}
          >
            {PERIOD_OPTIONS.map((opt) => (
              <ToggleButton key={opt.value} value={opt.value}>
                {opt.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
      </Paper>

      <Stack direction="row" flexWrap="wrap" gap={2} sx={{ mb: 3 }}>
        <Paper sx={{ p: 2, flex: 1, minWidth: 140, borderRadius: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Средний доход в месяц
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ color: INCOME_COLOR }}>
            {formatMoney(stats.avgIncome)}
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 140, borderRadius: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Средний расход в месяц
          </Typography>
          <Typography variant="h5" fontWeight={700} sx={{ color: EXPENSE_COLOR }}>
            {formatMoney(stats.avgExpense)}
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 140, borderRadius: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Итого баланс за период
          </Typography>
          <Typography
            variant="h5"
            fontWeight={700}
            sx={{ color: stats.totalBalance >= 0 ? INCOME_COLOR : EXPENSE_COLOR }}
          >
            {formatMoney(stats.totalBalance)}
          </Typography>
        </Paper>
        <Paper sx={{ p: 2, flex: 1, minWidth: 140, borderRadius: 3 }}>
          <Typography variant="caption" color="text.secondary">
            Тренд баланса (первый → последний месяц)
          </Typography>
          <Stack direction="row" alignItems="center" spacing={0.5}>
            {stats.balanceTrend >= 0 ? (
              <TrendingUpIcon sx={{ color: INCOME_COLOR, fontSize: 28 }} />
            ) : (
              <TrendingDownIcon sx={{ color: EXPENSE_COLOR, fontSize: 28 }} />
            )}
            <Typography
              variant="h5"
              fontWeight={700}
              sx={{ color: stats.balanceTrend >= 0 ? INCOME_COLOR : EXPENSE_COLOR }}
            >
              {stats.balanceTrend > 0 ? '+' : ''}{stats.balanceTrend}%
            </Typography>
          </Stack>
        </Paper>
        {stats.bestMonth && stats.bestMonth.balance > 0 && (
          <Paper sx={{ p: 2, flex: 1, minWidth: 160, borderRadius: 3, border: '1px solid', borderColor: 'success.light' }}>
            <Typography variant="caption" color="text.secondary">
              Лучший месяц (макс. баланс)
            </Typography>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: 'success.main' }}>
              {stats.bestMonth.monthLabel}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {formatMoney(stats.bestMonth.balance)}
            </Typography>
          </Paper>
        )}
        {stats.worstMonth && stats.worstMonth.balance < 0 && (
          <Paper sx={{ p: 2, flex: 1, minWidth: 160, borderRadius: 3, border: '1px solid', borderColor: 'error.light' }}>
            <Typography variant="caption" color="text.secondary">
              Худший месяц (мин. баланс)
            </Typography>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: 'error.main' }}>
              {stats.worstMonth.monthLabel}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {formatMoney(stats.worstMonth.balance)}
            </Typography>
          </Paper>
        )}
      </Stack>

      <Paper sx={{ p: 2, mb: 3, borderRadius: 3, overflow: 'hidden' }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
          Доходы и расходы по месяцам
        </Typography>
        <Box sx={{ height: 360 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 16, right: 16, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
              <XAxis dataKey="month" tick={{ fill: '#475569', fontSize: 12 }} />
              <YAxis tick={{ fill: '#475569' }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                formatter={(value: number) => [formatMoney(value), '']}
                labelFormatter={(label) => label}
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0' }}
              />
              <Legend />
              <Bar dataKey="Доход" fill={INCOME_COLOR} radius={[4, 4, 0, 0]} name="Доход" />
              <Bar dataKey="Расход" fill={EXPENSE_COLOR} radius={[4, 4, 0, 0]} name="Расход" />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Paper>

      <Paper sx={{ overflow: 'hidden', borderRadius: 3 }}>
        <Typography variant="subtitle1" fontWeight={600} sx={{ p: 2, pb: 0 }}>
          Таблица по месяцам
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Месяц</TableCell>
                <TableCell align="right">Доход</TableCell>
                <TableCell align="right">Расход</TableCell>
                <TableCell align="right">Баланс</TableCell>
                <TableCell align="right">Изменение к пред. мес.</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {monthlyData.map((row, idx) => {
                const ch = changePercent(idx);
                return (
                  <TableRow key={row.monthKey} hover>
                    <TableCell>{row.monthLabel}</TableCell>
                    <TableCell align="right" sx={{ color: INCOME_COLOR, fontWeight: 600 }}>
                      {formatMoney(row.income)}
                    </TableCell>
                    <TableCell align="right" sx={{ color: EXPENSE_COLOR, fontWeight: 600 }}>
                      {formatMoney(row.expense)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        fontWeight: 600,
                        color: row.balance >= 0 ? 'success.main' : 'error.main'
                      }}
                    >
                      {formatMoney(row.balance)}
                    </TableCell>
                    <TableCell align="right">
                      {ch !== null ? (
                        <Typography
                          component="span"
                          variant="body2"
                          sx={{
                            color: ch >= 0 ? 'success.main' : 'error.main',
                            fontWeight: 600
                          }}
                        >
                          {ch > 0 ? '+' : ''}{ch}%
                        </Typography>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};
