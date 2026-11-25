// Append-only audit trail helper (Admin-only visibility).
const { getDb } = require('../db/database');

function logAudit({ user = null, action, entity, entityId = null, details = '', ip = '' }) {
  try {
    getDb().prepare(`
      INSERT INTO audit_logs (actor_user_id, actor_role, action, entity, entity_id, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      user ? user.id : null,
      user ? user.role : 'anonymous',
      action,
      entity,
      entityId,
      details,
      ip || ''
    );
  } catch (err) {
    // Never crash a user request if audit logging hits a transient error
    if (process.env.NODE_ENV !== 'test') console.error('Audit log error:', err.message);
  }
}

function listAuditLogs({ limit = 100, action = '', search = '' } = {}) {
  const db = getDb();
  const where = [];
  const params = [];
  if (action) {
    where.push('a.action = ?');
    params.push(action);
  }
  if (search) {
    where.push('(a.details LIKE ? OR u.full_name LIKE ? OR a.entity LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like);
  }
  const sql = `
    SELECT a.*, u.full_name AS actor_name, u.email AS actor_email
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_user_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY a.id DESC
    LIMIT ?
  `;
  params.push(Number(limit));
  return db.prepare(sql).all(...params);
}

module.exports = { logAudit, listAuditLogs };
