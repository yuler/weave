-- +goose Up
-- 1. 确保 alex@example.com 作为主要管理员/预置用户存在
INSERT OR IGNORE INTO users (id, name, avatar, color, created_at)
VALUES ('alex@example.com', 'Alex', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alex', '#6366f1', CURRENT_TIMESTAMP);

-- 2. 将历史 demo 用户的文档迁移给 alex@example.com
UPDATE documents
SET owner_id = 'alex@example.com'
WHERE owner_id IN ('user-alice', 'user-bob', 'user-charlie', 'user-yule');

-- 3. 将现有的 user-xxx 成员复制为主键邮箱格式
INSERT OR IGNORE INTO users (id, name, avatar, color, created_at)
SELECT SUBSTR(id, 6) || '@example.com', name, avatar, color, created_at
FROM users
WHERE id LIKE 'user-%' AND id NOT IN ('user-alice', 'user-bob', 'user-charlie');

-- 4. 将其余文档的 owner_id 迁移为邮箱格式
UPDATE documents
SET owner_id = SUBSTR(owner_id, 6) || '@example.com'
WHERE owner_id LIKE 'user-%';

-- 5. 清理历史 user-xxx 用户记录
DELETE FROM users
WHERE id LIKE 'user-%';

-- +goose Down
INSERT OR IGNORE INTO users (id, name, avatar, color, created_at)
SELECT 'user-' || SUBSTR(id, 1, INSTR(id, '@') - 1), name, avatar, color, created_at
FROM users
WHERE id LIKE '%@example.com';

UPDATE documents
SET owner_id = 'user-' || SUBSTR(owner_id, 1, INSTR(owner_id, '@') - 1)
WHERE owner_id LIKE '%@example.com';

DELETE FROM users
WHERE id LIKE '%@example.com';
