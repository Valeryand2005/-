import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  TextField,
  Stack,
  Button
} from '@mui/material';
import { EventType } from '../types';
import { useEventColors } from '../context/EventColorsContext';

const typeLabels: [EventType, string][] = [
  ['UNIVERSITY', 'Пары (старый тип)'],
  ['LECTURE', 'Лекция'],
  ['LAB', 'Лаба'],
  ['COURSE', 'Курсы'],
  ['TUTORING', 'Репетиторство'],
  ['PERSONAL', 'Личные дела/дедлайны'],
  ['MAFIA', 'Мафия'],
  ['SPORT', 'Спорт']
];

export const SettingsPage: React.FC = () => {
  const { colors, setColor, resetColors, defaultColors } = useEventColors();

  return (
    <Box>
      <Typography variant="h4" gutterBottom fontWeight={600} color="text.primary">
        Настройки
      </Typography>
      <Typography variant="subtitle1" gutterBottom color="text.secondary">
        Настройка цветовой схемы типов занятий и общих параметров.
      </Typography>

      <Grid container spacing={3} sx={{ mt: 1 }}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Цвета типов занятий
            </Typography>
            {typeLabels.map(([type, label]) => (
              <Stack
                key={type}
                direction="row"
                spacing={2}
                alignItems="center"
                sx={{ mb: 1.5 }}
              >
                <Box
                  sx={{
                    width: 24,
                    height: 24,
                    borderRadius: 1,
                    border: '1px solid rgba(0,0,0,0.1)',
                    backgroundColor: colors[type]
                  }}
                />
                <TextField
                  label={label}
                  value={colors[type] ?? defaultColors[type]}
                  onChange={(e) => setColor(type, e.target.value)}
                  size="small"
                  fullWidth
                />
              </Stack>
            ))}
            <Button onClick={resetColors} size="small">
              Сбросить по умолчанию
            </Button>
            <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>
              Цвета сохраняются в браузере и используются в календаре и списках.
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Уведомления и прочие настройки
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Здесь можно будет настраивать уведомления (за 1/3/7 дней до дедлайна), часовой пояс,
              формат дат, экспорт в календарь и другие параметры. Сейчас реализована только
              демонстрация интерфейса.
            </Typography>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};
