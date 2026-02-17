## Универсальное расписание

React + TypeScript‑приложение с зелёной темой для управления расписанием, дедлайнами и базой учеников. Backend — Node.js (Express) + SQLite/PostgreSQL (Prisma).

### Установка и запуск

**1. Установите зависимости (корень и backend):**

```bash
npm install
cd backend && npm install && cd ..
```

**2. Настройте БД (один раз):**

```bash
cd backend
npm run db:generate
npm run db:push
npm run db:seed
cd ..
```

**3. Запуск всего проекта (бэкенд + фронт):**

```bash
npm run dev
```

- Фронт: **http://localhost:5173**
- Бэкенд API: **http://localhost:3001**

Только фронт: `npm run dev:only`. Только бэкенд: `cd backend && npm run dev`.

### Структура

- `src/App.tsx` — маршрутизация по основным модулям.
- `src/layout/AppLayout.tsx` — общий layout с шапкой и боковым меню.
- `src/pages/*` — страницы дашборда, календаря, дедлайнов, учеников, поиска и настроек.
- `src/theme/*` — светлая/тёмная MUI‑тема в зелёных тонах.
- `src/mockData.ts` — временные данные до подключения backend.


