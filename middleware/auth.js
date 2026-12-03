// Authentication, Role-Based Access Control (RBAC), and record ownership checks.
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { getUnreadCount } = require('../models/notificationModel');

const ROLE_LABELS = {
  student: 'Student (Intern)',
  coordinator: 'LEAP Coordinator',
  mentor: 'Academic Supervisor (Mentor)',
  supervisor: 'Host Organisation Supervisor',
  admin: 'Admin / Management',
};

// Loads the signed-in user into req.user and res.locals for views.
async function attachUser(req, res, next) {
  res.locals.currentUser = null;
  res.locals.unreadNotifications = 0;
  res.locals.roleLabels = ROLE_LABELS;
  res.locals.flash = req.session ? req.session.flash || null : null;
  if (req.session && req.session.flash) {
    delete req.session.flash;
  }

  if (req.session && req.session.userId) {
    const user = await userModel.findUserById(req.session.userId);
    if (user && user.is_active) {
      req.user = user;
      res.locals.currentUser = user;
      res.locals.unreadNotifications = await getUnreadCount(user.id);
    } else {
      req.session.destroy(() => {});
    }
  }
  next();
}

function setFlash(req, type, message) {
  if (req.session) {
    req.session.flash = { type, message };
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.accepts('html')) {
      return res.redirect('/login');
    }
    return res.status(401).json({ error: 'Authentication required.' });
  }
  next();
}

// Restricts a route to specific roles. Returns HTTP 403 for authenticated users without permission.
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.redirect('/login');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        message: 'Your account role does not have permission to access this page.',
      });
    }
    next();
  };
}

// Ownership guard: checks whether the current user is allowed to view/modify a specific placement.
function canAccessPlacement(user, placement) {
  if (!user || !placement) return false;
  if (user.role === 'admin' || user.role === 'coordinator') return true;
  if (user.role === 'student') return placement.student_user_id === user.id;
  if (user.role === 'mentor') return placement.mentor_id === user.id;
  if (user.role === 'supervisor') {
    return placement.supervisor_id === user.id || (user.organization_id && placement.organization_id === user.organization_id);
  }
  return false;
}

function requirePlacementAccess(paramName = 'placementId') {
  return async (req, res, next) => {
    const id = Number(req.params[paramName] || (req.body && req.body.placement_id));
    const placement = await placementModel.getPlacementById(id);
    if (!placement) {
      return res.status(404).render('errors/404', { title: 'Not Found', message: 'Placement record not found.' });
    }
    if (!canAccessPlacement(req.user, placement)) {
      return res.status(403).render('errors/403', {
        title: 'Access Denied',
        message: 'You can only view internship records assigned to your account.',
      });
    }
    req.placement = placement;
    next();
  };
}

module.exports = {
  ROLE_LABELS,
  attachUser,
  setFlash,
  requireAuth,
  requireRole,
  canAccessPlacement,
  requirePlacementAccess,
};
