# Один коммит (PowerShell)
# Запуск: .\git-setup-one.ps1

$ErrorActionPreference = "Stop"

git init
git add .
git commit -m "feat: Универсальное расписание (фронтенд + бэкенд)"

Write-Host "Готово. Один коммит создан."
Write-Host "Добавьте remote: git remote add origin <URL>"
Write-Host "Отправьте: git push -u origin main"
