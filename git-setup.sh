#!/bin/sh
# Настройка Git-репозитория (выполните в Git Bash или терминале)

set -e

# 1. Инициализация репозитория
git init

# 2. Первый коммит: конфигурация проекта
git add .gitignore package.json package-lock.json vite.config.ts tsconfig.json index.html
git add .env.example 2>/dev/null || true
git commit -m "chore: конфигурация проекта (Vite, TypeScript, зависимости)"

# 3. Второй коммит: бэкенд
git add backend/
git commit -m "feat: бэкенд (Express, Prisma, API)"

# 4. Третий коммит: фронтенд
git add src/
git commit -m "feat: фронтенд (React, MUI, страницы приложения)"

# 5. Четвёртый коммит: README и прочее
git add README.md 2>/dev/null || true
git status
echo ""
echo "Готово. Репозиторий создан с 3-4 коммитами."
echo "Добавьте удалённый репозиторий: git remote add origin <URL>"
echo "Отправьте: git push -u origin main"
echo "Если ветка называется master: git branch -M main && git push -u origin main"
