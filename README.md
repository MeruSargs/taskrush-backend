# TaskRush Backend

Node.js + PostgreSQL + Stripe API сервер для приложения TaskRush.

## Быстрый старт

### 1. Установи зависимости
```bash
npm install
```

### 2. Настрой окружение
```bash
cp .env.example .env
# Открой .env и заполни все переменные
```

### 3. Создай базу данных PostgreSQL
```bash
# Установи PostgreSQL если нет: brew install postgresql
# Создай БД:
psql -U postgres -c "CREATE DATABASE taskrush;"
```

### 4. Запусти миграции (создаёт таблицы)
```bash
npm run db:migrate
```

### 5. Заполни начальные данные (категории)
```bash
npm run db:seed
```

### 6. Запусти сервер
```bash
npm run dev     # разработка (с авто-перезапуском)
npm start       # продакшн
```

Сервер запустится на http://localhost:3000

---

## API Endpoints

### Auth
| Method | URL | Описание |
|--------|-----|----------|
| POST | /v1/auth/register | Регистрация |
| POST | /v1/auth/login | Вход |
| POST | /v1/auth/logout | Выход |

### Categories
| Method | URL | Описание |
|--------|-----|----------|
| GET | /v1/categories | Все активные категории |
| POST | /v1/categories | Добавить категорию (admin) |
| PATCH | /v1/categories/:id | Изменить/отключить категорию |

### Tasks
| Method | URL | Описание |
|--------|-----|----------|
| GET | /v1/tasks | Список заданий |
| POST | /v1/tasks | Создать задание + оплата |
| GET | /v1/tasks/:id | Детали задания |
| POST | /v1/tasks/:id/accept | Работник берёт задание |
| POST | /v1/tasks/:id/proof | Загрузить фото доказательство |
| POST | /v1/tasks/:id/confirm | Клиент подтверждает → выплата |
| POST | /v1/tasks/:id/cancel | Отмена + возврат денег |

### Users
| Method | URL | Описание |
|--------|-----|----------|
| GET | /v1/users/me | Профиль текущего пользователя |
| PUT | /v1/users/me | Обновить профиль |
| POST | /v1/users/me/device-token | Сохранить APNs токен |

---

## Добавить новую категорию

Без обновления приложения — просто SQL запрос:

```sql
INSERT INTO categories (name_cs, name_en, emoji, sort_order)
VALUES ('Fotograf', 'Photography', '📷', 9);
```

Или через API:
```bash
curl -X POST http://localhost:3000/v1/categories \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name_cs":"Fotograf","name_en":"Photography","emoji":"📷","sort_order":9}'
```

---

## Деплой (Railway — самый простой вариант)

1. Зайди на [railway.app](https://railway.app)
2. New Project → Deploy from GitHub
3. Добавь PostgreSQL плагин
4. Заполни переменные из .env.example в настройках
5. Готово — Railway даст тебе URL типа `https://taskrush-api.railway.app`

---

## Stripe настройка

1. Создай аккаунт на [stripe.com](https://stripe.com)
2. Включи **Stripe Connect** для выплат работникам
3. Возьми ключи из Dashboard → Developers → API Keys
4. Для тестирования используй карту: `4242 4242 4242 4242`

## Структура
```
src/
├── index.js              ← Express сервер
├── db/
│   ├── index.js          ← Подключение к PostgreSQL
│   ├── migrate.js        ← Создание таблиц
│   └── seed.js           ← Начальные данные
├── middleware/
│   └── auth.js           ← JWT проверка
├── routes/
│   ├── auth.js           ← Регистрация/вход
│   ├── categories.js     ← Категории (динамические!)
│   ├── tasks.js          ← Задания + статусная машина
│   └── users.js          ← Профиль
└── services/
    ├── payment.js        ← Stripe escrow
    └── notifications.js  ← Apple Push Notifications
```
