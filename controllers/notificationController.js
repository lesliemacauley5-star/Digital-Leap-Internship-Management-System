// In-app notifications controller for all authenticated users.
const notificationModel = require('../models/notificationModel');
const { setFlash } = require('../middleware/auth');

async function showNotifications(req, res) {
  const notifications = await notificationModel.listNotificationsForUser(req.user.id, 80);
  res.render('notifications/index', {
    title: 'Notifications',
    notifications,
  });
}

async function markRead(req, res) {
  const id = Number(req.params.id);
  if (Number.isInteger(id) && id > 0) {
    await notificationModel.markAsRead(id, req.user.id);
  }
  const nextUrl = String(req.body.next || '/notifications');
  const safeNext = nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : '/notifications';
  res.redirect(safeNext);
}

async function markAllRead(req, res) {
  await notificationModel.markAllAsRead(req.user.id);
  setFlash(req, 'success', 'All notifications marked as read.');
  res.redirect('/notifications');
}

module.exports = { showNotifications, markRead, markAllRead };
