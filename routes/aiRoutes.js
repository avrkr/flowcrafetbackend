import express from 'express';
import { body } from 'express-validator';
import {
    generateFlowFromText,
    suggestImprovements,
    generateWireframe,
    optimizeLayout,
    getAIStatus
} from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validator.js';

const router = express.Router();

// Validation rules
const generateFlowValidation = [
    body('description')
        .trim()
        .isLength({ min: 10, max: 1000 })
        .withMessage('Description must be between 10 and 1000 characters'),
    body('flowType')
        .optional()
        .isIn(['workflow', 'call-flow', 'user-journey', 'decision-tree', 'process-flow'])
        .withMessage('Invalid flow type'),
    body('saveToDb')
        .optional()
        .isBoolean()
        .withMessage('saveToDb must be a boolean')
];

const suggestImprovementsValidation = [
    body('flowId')
        .trim()
        .notEmpty()
        .withMessage('Flow ID is required')
];

const generateWireframeValidation = [
    body('description')
        .trim()
        .isLength({ min: 10, max: 1000 })
        .withMessage('Description must be between 10 and 1000 characters'),
    body('saveToDb')
        .optional()
        .isBoolean()
        .withMessage('saveToDb must be a boolean')
];

const optimizeLayoutValidation = [
    body('flowId')
        .trim()
        .notEmpty()
        .withMessage('Flow ID is required')
];

// All routes require authentication
router.use(protect);

// AI endpoints
router.get('/status', getAIStatus);
router.post('/generate-flow', generateFlowValidation, validate, generateFlowFromText);
router.post('/generate-wireframe', generateWireframeValidation, validate, generateWireframe);
router.post('/suggest-improvements', suggestImprovementsValidation, validate, suggestImprovements);
router.post('/optimize-layout', optimizeLayoutValidation, validate, optimizeLayout);

export default router;
