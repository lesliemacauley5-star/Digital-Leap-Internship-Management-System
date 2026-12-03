// In-app notifications data-access helpers for all 5 RBAC roles (dual SQLite / PostgreSQL).
const { queryOne, queryAll, execute } = require('../db/database');

async function createNotification({ userId, title, message, link = '/dashboard' }) {
  if (!userId || !title || !message) return null;
  try {
    const res = await execute(`
      INSERT INTO notifications (user_id, title, message, link)
      VALUES (?, ?, ?, ?)
    `, [Number(userId), String(title).slice(0, 140), String(message).slice(0, 500), String(link || '/dashboard').slice(0, 250)]);
    return res.lastInsertRowid;
  } catch (err) {
    return null;
  }
}

async function notifyRole(role, { title, message, link = '/dashboard', excludeUserId = null }) {
  const users = await queryAll('SELECT id FROM users WHERE role = ? AND is_active = 1', [role]);
  for (const u of users) {
    if (excludeUserId && u.id === excludeUserId) continue;
    await createNotification({ userId: u.id, title, message, link });
  }
}

async function getUnreadCount(userId) {
  if (!userId) return 0;
  try {
    const row = await queryOne('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
    return row ? Number(row.c || 0) : 0;
  } catch (err) {
    return 0;
  }
}

async function listNotificationsForUser(userId, limit = 60) {
  return queryAll(`
    SELECT * FROM notifications
    WHERE user_id = ?
    ORDER BY is_read ASC, created_at DESC, id DESC
    LIMIT ?
  `, [userId, limit]);
}

async function markAsRead(notificationId, userId) {
  await execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [notificationId, userId]);
}

async function markAllAsRead(userId) {
  await execute('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);
}

module.exports = {
  createNotification,
  notifyRole,
  getUnreadCount,
  listNotificationsForUser,
  markAsRead,
  markAllAsRead,
};
