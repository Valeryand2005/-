# Backend — Универсальное расписание

Backend на **Node.js (Express + TypeScript)** с **SQLite** по умолчанию и ORM **Prisma**. Работает без Docker.

## Требования

- Node.js 18+

## Установка

```bash
cd backend
npm install
```

## Настройка БД

По умолчанию используется **SQLite** (файл `prisma/dev.db`) — ничего дополнительно ставить не нужно.

1. Примените схему и создайте таблицы:

```bash
npm run db:generate
npm run db:push
```

2. (Опционально) Заполните тестовыми данными:

```bash
npm run db:seed
```

**PostgreSQL (опционально):** в `prisma/schema.prisma` замените `provider = "sqlite"` на `provider = "postgresql"`, в `.env` укажите `DATABASE_URL="postgresql://..."`. Для локального PostgreSQL можно использовать `docker compose up -d`.

## Запуск

- Разработка (с hot-reload): `npm run dev`
- Продакшен: `npm run build` и `npm start`

По умолчанию сервер слушает порт **3001**.

## API

Базовый URL: `http://localhost:3001/api`

| Ресурс | Методы | Описание |
|--------|--------|----------|
| `/events` | GET, POST | События календаря |
| `/events/:id` | PATCH, DELETE | Обновление/удаление события |
| `/deadlines` | GET, POST | Дедлайны |
| `/deadlines/:id` | PATCH, DELETE | Обновление/удаление дедлайна |
| `/students` | GET, POST | Ученики (с уроками и платежами) |
| `/students/:id` | GET, PATCH, DELETE | Один ученик |
| `/students/:studentId/lessons` | POST | Добавить урок |
| `/students/:studentId/lessons/:lessonId` | PATCH, DELETE | Урок |
| `/students/:studentId/payments` | POST | Добавить платёж |
| `/students/:studentId/payments/:paymentId` | PATCH, DELETE | Платёж |
| `/finances/salary` | GET, POST | Доходы (зарплата) |
| `/finances/salary/:id` | DELETE | Удалить запись дохода |
| `/finances/expenses` | GET, POST | Расходы |
| `/finances/expenses/:id` | DELETE | Удалить расход |
| `/sports/sessions` | GET, POST | Спортивные сессии |
| `/sports/sessions/:id` | PATCH, DELETE | Сессия |
| `/sports/kbju` | GET, POST | Записи КБЖУ |
| `/sports/kbju/:id` | DELETE | Удалить запись КБЖУ |
| `/health` | GET | Проверка работы сервера |

Формат данных совпадает с типами на фронте (см. `src/types.ts` в корне проекта).

## Полезные команды

- `npm run db:studio` — открыть Prisma Studio для просмотра и редактирования БД.
- `npm run db:migrate` — создать миграцию после изменения `prisma/schema.prisma`.




