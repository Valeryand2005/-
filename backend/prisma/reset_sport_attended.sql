-- Сброс статуса посещения у всех существующих тренировок
-- Устанавливает attended = NULL (нейтральное состояние) для всех записей
UPDATE "sport_sessions" SET "attended" = NULL WHERE "attended" IS NOT NULL;
