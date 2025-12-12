import geminiService from '../services/geminiService.js';
import Flow from '../models/Flow.js';

/**
 * @desc    Generate flow from text description using Gemini AI
 * @route   POST /api/ai/generate-flow
 * @access  Private
 */
export const generateFlowFromText = async (req, res) => {
    try {
        const { description, flowType, saveToDb = true } = req.body;

        if (!description) {
            return res.status(400).json({
                success: false,
                message: 'Description is required'
            });
        }

        if (!geminiService.isEnabled()) {
            return res.status(503).json({
                success: false,
                message: 'AI service is not available. Please configure GEMINI_API_KEY.'
            });
        }

        // Generate flow using Gemini
        const flowData = await geminiService.generateFlow(description, flowType);

        // Optionally save to database
        let savedFlow = null;
        if (saveToDb) {
            savedFlow = await Flow.create({
                name: flowData.name,
                description: flowData.description,
                nodes: flowData.nodes,
                edges: flowData.edges,
                tags: ['ai-generated', flowType || 'workflow'],
                createdBy: req.user._id,
                lastEditedBy: req.user._id
            });

            const populatedFlow = await Flow.findById(savedFlow._id)
                .populate('createdBy', 'name email avatar');

            return res.status(201).json({
                success: true,
                message: 'Flow generated and saved successfully',
                data: {
                    flow: populatedFlow
                }
            });
        }

        res.status(200).json({
            success: true,
            message: 'Flow generated successfully',
            data: flowData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error generating flow',
            error: error.message
        });
    }
};

/**
 * @desc    Get AI suggestions for flow improvement
 * @route   POST /api/ai/suggest-improvements
 * @access  Private
 */
export const suggestImprovements = async (req, res) => {
    try {
        const { flowId } = req.body;

        if (!flowId) {
            return res.status(400).json({
                success: false,
                message: 'Flow ID is required'
            });
        }

        if (!geminiService.isEnabled()) {
            return res.status(503).json({
                success: false,
                message: 'AI service is not available. Please configure GEMINI_API_KEY.'
            });
        }

        const flow = await Flow.findById(flowId);
        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        const suggestions = await geminiService.suggestImprovements(flow);

        res.status(200).json({
            success: true,
            message: 'Suggestions generated successfully',
            data: suggestions
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error generating suggestions',
            error: error.message
        });
    }
};

/**
 * @desc    Generate wireframe/webpage mockup from description
 * @route   POST /api/ai/generate-wireframe
 * @access  Private
 */
export const generateWireframe = async (req, res) => {
    try {
        const { description, saveToDb = true } = req.body;

        if (!description) {
            return res.status(400).json({
                success: false,
                message: 'Description is required'
            });
        }

        if (!geminiService.isEnabled()) {
            return res.status(503).json({
                success: false,
                message: 'AI service is not available. Please configure GEMINI_API_KEY.'
            });
        }

        const wireframeData = await geminiService.generateWireframe(description);

        if (saveToDb) {
            const savedFlow = await Flow.create({
                name: wireframeData.name,
                description: wireframeData.description,
                nodes: wireframeData.nodes,
                edges: wireframeData.edges,
                tags: ['ai-generated', 'wireframe'],
                createdBy: req.user._id,
                lastEditedBy: req.user._id
            });

            const populatedFlow = await Flow.findById(savedFlow._id)
                .populate('createdBy', 'name email avatar');

            return res.status(201).json({
                success: true,
                message: 'Wireframe generated and saved successfully',
                data: {
                    flow: populatedFlow
                }
            });
        }

        res.status(200).json({
            success: true,
            message: 'Wireframe generated successfully',
            data: wireframeData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error generating wireframe',
            error: error.message
        });
    }
};

/**
 * @desc    Optimize flow layout using AI
 * @route   POST /api/ai/optimize-layout
 * @access  Private
 */
export const optimizeLayout = async (req, res) => {
    try {
        const { flowId } = req.body;

        if (!flowId) {
            return res.status(400).json({
                success: false,
                message: 'Flow ID is required'
            });
        }

        if (!geminiService.isEnabled()) {
            return res.status(503).json({
                success: false,
                message: 'AI service is not available. Please configure GEMINI_API_KEY.'
            });
        }

        const flow = await Flow.findById(flowId);
        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        const optimizedPositions = await geminiService.optimizeLayout(flow.nodes);

        // Update node positions
        const updatedNodes = flow.nodes.map(node => {
            const optimized = optimizedPositions.find(n => n.id === node.id);
            if (optimized) {
                return { ...node, position: optimized.position };
            }
            return node;
        });

        flow.nodes = updatedNodes;
        flow.lastEditedBy = req.user._id;
        await flow.save();

        res.status(200).json({
            success: true,
            message: 'Layout optimized successfully',
            data: {
                nodes: updatedNodes
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error optimizing layout',
            error: error.message
        });
    }
};

/**
 * @desc    Check if AI service is available
 * @route   GET /api/ai/status
 * @access  Private
 */
export const getAIStatus = async (req, res) => {
    res.status(200).json({
        success: true,
        data: {
            enabled: geminiService.isEnabled(),
            provider: 'Google Gemini',
            features: [
                'Flow Generation',
                'Wireframe Generation',
                'Improvement Suggestions',
                'Layout Optimization'
            ]
        }
    });
};
