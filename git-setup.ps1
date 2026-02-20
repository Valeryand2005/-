# Настройка Git-репозитория (PowerShell)
# Запуск: .\git-setup.ps1

$ErrorActionPreference = "Stop"

Write-Host "1. Инициализация репозитория..."
git init

Write-Host "2. Добавление .gitignore и конфигов..."
git add .gitignore package.json package-lock.json vite.config.ts tsconfig.json index.html
if (Test-Path .env.example) { git add .env.example }

Write-Host "3. Первый коммит: конфигурация проекта..."
git commit -m "chore: конфигурация проекта (Vite, TypeScript, зависимости)"

Write-Host "4. Второй коммит: бэкенд..."
git add backend/
git commit -m "feat: бэкенд (Express, Prisma, API)"

Write-Host "5. Третий коммит: фронтенд..."
git add src/
git commit -m "feat: фронтенд (React, MUI, страницы приложения)"

if (Test-Path README.md) {
    git add README.md
    git commit -m "docs: README"
}

Write-Host ""
Write-Host "Готово. Репозиторий создан с последовательными коммитами."
Write-Host "Добавьте удалённый репозиторий: git remote add origin <URL>"
Write-Host "Переименуйте ветку (если нужно): git branch -M main"
Write-Host "Отправьте: git push -u origin main"
