// Per-placement check-in & messaging thread (dual SQLite / PostgreSQL).
const { queryAll, execute } = require('../db/database');
const placementModel = require('../models/placementModel');
const { createNotification } = require('../models/notificationModel');
const { logAudit } = require('../models/auditModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

async function listAccessiblePlacements(user) {
  const baseSql = `
    SELECT pl.id, pl.status, pl.track, pl.position_title,
           u.full_name AS student_name, u.id AS student_user_id,
           s.student_no, o.name AS org_name,
           pl.mentor_id, pl.supervisor_id, pl.organization_id,
           (SELECT COUNT(*) FROM placement_messages pm WHERE pm.placement_id = pl.id) AS msg_count
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;

  if (user.role === 'student') {
    return queryAll(baseSql + ' WHERE s.user_id = ? ORDER BY pl.id DESC', [user.id]);
  }
  if (user.role === 'mentor') {
    return queryAll(baseSql + ' WHERE pl.mentor_id = ? ORDER BY pl.id DESC', [user.id]);
  }
  if (user.role === 'supervisor') {
    return user.organization_id
      ? queryAll(baseSql + ' WHERE pl.supervisor_id = ? OR pl.organization_id = ? ORDER BY pl.id DESC', [user.id, user.organization_id])
      : queryAll(baseSql + ' WHERE pl.supervisor_id = ? ORDER BY pl.id DESC', [user.id]);
  }
  return queryAll(baseSql + ' ORDER BY pl.id DESC LIMIT 40');
}

async function showMessages(req, res) {
  const placements = await listAccessiblePlacements(req.user);
  const requestedId = Number(req.query.placement || (placements[0] && placements[0].id) || 0);
  const activePlacement = placements.find((p) => p.id === requestedId) || placements[0] || null;

  let messages = [];
  if (activePlacement) {
    messages = await queryAll(`
      SELECT pm.*, u.full_name AS sender_name, u.role AS sender_role, u.avatar_path AS sender_avatar
      FROM placement_messages pm
      JOIN users u ON u.id = pm.sender_id
      WHERE pm.placement_id = ?
      ORDER BY pm.created_at ASC, pm.id ASC
    `, [activePlacement.id]);
  }

  res.render('messages/index', {
    title: 'Placement Messages',
    placements,
    activePlacement,
    messages,
  });
}

async function postMessage(req, res) {
  const placementId = Number(req.params.placementId);
  const body = String((req.body && req.body.body) || '').trim();
  const placement = await placementModel.getPlacementById(placementId);

  if (!placement || !canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', {
      title: 'Access Denied',
      message: 'You do not have permission to post messages on this placement.',
    });
  }

  if (body.length < 1 || body.length > 1500) {
    setFlash(req, 'error', 'Message must be between 1 and 1,500 characters.');
    return res.redirect(`/messages?placement=${placementId}`);
  }

  const ins = await execute('INSERT INTO placement_messages (placement_id, sender_id, body) VALUES (?, ?, ?)', [placementId, req.user.id, body]);

  const recipients = new Set([placement.student_user_id, placement.mentor_id, placement.supervisor_id].filter(Boolean));
  recipients.delete(req.user.id);
  for (const uid of recipients) {
    await createNotification({
      userId: uid,
      title: `New message from ${req.user.full_name}`,
      message: body.length > 120 ? body.slice(0, 117) + '...' : body,
      link: `/messages?placement=${placementId}`,
    });
  }

  await logAudit({
    user: req.user,
    action: 'MESSAGE_POSTED',
    entity: 'placement_messages',
    entityId: ins.lastInsertRowid,
    details: `Posted check-in message on placement #${placementId}.`,
    ip: req.ip,
  });

  setFlash(req, 'success', 'Message sent.');
  res.redirect(`/messages?placement=${placementId}`);
}

module.exports = { showMessages, postMessage };
