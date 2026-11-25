const express = require('express');
const { requireAuth } = require('../middleware/auth');
const formController = require('../controllers/formController');

const router = express.Router();

router.get('/forms', requireAuth, formController.showFormsPage);
router.post('/forms/:placementId/:code', requireAuth, formController.saveForm);
router.get('/forms/:placementId/:code/pdf', requireAuth, formController.exportFormPdf);

module.exports = router;
