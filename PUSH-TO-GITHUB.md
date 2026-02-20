# Отправка проекта в GitHub

Репозиторий: **https://github.com/Valeryand2005/-.git**

## Шаг 1. Инициализация и коммиты

Откройте **Командную строку (cmd)** или **Git Bash** в папке проекта и выполните:

### Вариант А — последовательные коммиты (3–4 коммита)

```cmd
git init
git add .gitignore package.json package-lock.json vite.config.ts tsconfig.json index.html
git commit -m "chore: конфигурация проекта"

git add backend/
git commit -m "feat: бэкенд (Express, Prisma, API)"

git add src/
git commit -m "feat: фронтенд (React, MUI)"

git add README.md
git commit -m "docs: README"
```

### Вариант Б — один коммит

```cmd
git init
git add .
git commit -m "feat: Универсальное расписание (фронтенд + бэкенд)"
```

## Шаг 2. Подключение удалённого репозитория и отправка

```cmd
git remote add origin https://github.com/Valeryand2005/-.git
git branch -M main
git push -u origin main
```

Готово. Код будет в репозитории https://github.com/Valeryand2005/-

---

**Если попросит логин/пароль:** используйте **Personal Access Token** вместо пароля (GitHub → Settings → Developer settings → Personal access tokens). Или настройте [Git Credential Manager](https://docs.github.com/en/get-started/getting-started-with-git/caching-your-github-credentials-in-git).
