import express from 'express';
import { body } from 'express-validator';
import {
    getFlows,
    getFlow,
    createFlow,
    updateFlow,
    deleteFlow,
    validateFlow,
    exportFlow,
    importFlow,
    getFlowVersions,
    restoreFlowVersion,
    duplicateFlow
} from '../controllers/flowController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validator.js';

const router = express.Router();

// Validation rules
const createFlowValidation = [
    body('name')
        .trim()
        .isLength({ min: 3, max: 100 })
        .withMessage('Flow name must be between 3 and 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Description cannot exceed 500 characters')
];

// All routes require authentication
router.use(protect);

// Flow CRUD
router.route('/')
    .get(getFlows)
    .post(createFlowValidation, validate, createFlow);

router.route('/:id')
    .get(getFlow)
    .put(updateFlow)
    .delete(deleteFlow);

// Flow operations
router.get('/:id/validate', validateFlow);
router.get('/:id/export', exportFlow);
router.post('/import', importFlow);
router.get('/:id/versions', getFlowVersions);
router.post('/:id/restore/:versionNumber', restoreFlowVersion);
router.post('/:id/duplicate', duplicateFlow);

export default router;
