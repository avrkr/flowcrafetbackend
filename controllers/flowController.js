import Flow from '../models/Flow.js';
import mongoose from 'mongoose';

/**
 * @desc    Get all flows for logged in user
 * @route   GET /api/flows
 * @access  Private
 */
export const getFlows = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            tags = '',
            sortBy = 'updatedAt',
            order = 'desc'
        } = req.query;

        // Build query
        const query = {
            $or: [
                { createdBy: req.user._id },
                { 'collaborators.user': req.user._id },
                { isPublic: true }
            ]
        };

        // Add search filter
        if (search) {
            query.$and = query.$and || [];
            query.$and.push({
                $or: [
                    { name: { $regex: search, $options: 'i' } },
                    { description: { $regex: search, $options: 'i' } }
                ]
            });
        }

        // Add tags filter
        if (tags) {
            const tagArray = tags.split(',').map(tag => tag.trim());
            query.tags = { $in: tagArray };
        }

        // Calculate pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);
        const sortOrder = order === 'asc' ? 1 : -1;

        // Execute query
        const flows = await Flow.find(query)
            .populate('createdBy', 'name email avatar')
            .populate('lastEditedBy', 'name email')
            .sort({ [sortBy]: sortOrder })
            .skip(skip)
            .limit(parseInt(limit));

        const total = await Flow.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                flows,
                pagination: {
                    total,
                    page: parseInt(page),
                    pages: Math.ceil(total / parseInt(limit)),
                    limit: parseInt(limit)
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching flows',
            error: error.message
        });
    }
};

/**
 * @desc    Get single flow by ID
 * @route   GET /api/flows/:id
 * @access  Private
 */
export const getFlow = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id)
            .populate('createdBy', 'name email avatar')
            .populate('lastEditedBy', 'name email')
            .populate('collaborators.user', 'name email avatar');

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        // Check if user has access
        const hasAccess =
            flow.createdBy._id.toString() === req.user._id.toString() ||
            flow.collaborators.some(c => c.user._id.toString() === req.user._id.toString()) ||
            flow.isPublic;

        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to access this flow'
            });
        }

        res.status(200).json({
            success: true,
            data: {
                flow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching flow',
            error: error.message
        });
    }
};

/**
 * @desc    Create new flow
 * @route   POST /api/flows
 * @access  Private
 */
export const createFlow = async (req, res) => {
    try {
        const { name, description, nodes = [], edges = [], tags = [] } = req.body;

        const flow = await Flow.create({
            name,
            description,
            nodes,
            edges,
            tags,
            createdBy: req.user._id,
            lastEditedBy: req.user._id
        });

        const populatedFlow = await Flow.findById(flow._id)
            .populate('createdBy', 'name email avatar');

        res.status(201).json({
            success: true,
            message: 'Flow created successfully',
            data: {
                flow: populatedFlow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error creating flow',
            error: error.message
        });
    }
};

/**
 * @desc    Update flow
 * @route   PUT /api/flows/:id
 * @access  Private
 */
export const updateFlow = async (req, res) => {
    try {
        let flow = await Flow.findById(req.params.id);

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        // Check if user has edit permission
        const isOwner = flow.createdBy.toString() === req.user._id.toString();
        const collaborator = flow.collaborators.find(
            c => c.user.toString() === req.user._id.toString()
        );
        const canEdit = isOwner || (collaborator && collaborator.permission === 'edit');

        if (!canEdit) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to edit this flow'
            });
        }

        // Update fields
        const allowedFields = ['name', 'description', 'nodes', 'edges', 'viewport', 'tags', 'isPublic', 'thumbnail'];
        const updates = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        updates.lastEditedBy = req.user._id;

        flow = await Flow.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        ).populate('createdBy', 'name email avatar')
            .populate('lastEditedBy', 'name email');

        res.status(200).json({
            success: true,
            message: 'Flow updated successfully',
            data: {
                flow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error updating flow',
            error: error.message
        });
    }
};

/**
 * @desc    Delete flow
 * @route   DELETE /api/flows/:id
 * @access  Private
 */
export const deleteFlow = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id);

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        // Only owner can delete
        if (flow.createdBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only the owner can delete this flow'
            });
        }

        await flow.deleteOne();

        res.status(200).json({
            success: true,
            message: 'Flow deleted successfully'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error deleting flow',
            error: error.message
        });
    }
};

/**
 * @desc    Validate flow
 * @route   GET /api/flows/:id/validate
 * @access  Private
 */
export const validateFlow = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id);

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        const validation = flow.validateFlow();

        res.status(200).json({
            success: true,
            data: validation
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error validating flow',
            error: error.message
        });
    }
};

/**
 * @desc    Export flow as JSON
 * @route   GET /api/flows/:id/export
 * @access  Private
 */
export const exportFlow = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id);

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        const exportData = flow.exportToJSON();

        res.status(200).json({
            success: true,
            data: exportData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error exporting flow',
            error: error.message
        });
    }
};

/**
 * @desc    Import flow from JSON
 * @route   POST /api/flows/import
 * @access  Private
 */
export const importFlow = async (req, res) => {
    try {
        const { name, description, nodes, edges, viewport, tags } = req.body;

        const flow = await Flow.create({
            name,
            description,
            nodes: nodes || [],
            edges: edges || [],
            viewport: viewport || { x: 0, y: 0, zoom: 1 },
            tags: tags || [],
            createdBy: req.user._id,
            lastEditedBy: req.user._id
        });

        const populatedFlow = await Flow.findById(flow._id)
            .populate('createdBy', 'name email avatar');

        res.status(201).json({
            success: true,
            message: 'Flow imported successfully',
            data: {
                flow: populatedFlow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error importing flow',
            error: error.message
        });
    }
};

/**
 * @desc    Get flow versions
 * @route   GET /api/flows/:id/versions
 * @access  Private
 */
export const getFlowVersions = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id)
            .populate('versions.createdBy', 'name email');

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        res.status(200).json({
            success: true,
            data: {
                currentVersion: flow.version,
                versions: flow.versions
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error fetching versions',
            error: error.message
        });
    }
};

/**
 * @desc    Restore flow to specific version
 * @route   POST /api/flows/:id/restore/:versionNumber
 * @access  Private
 */
export const restoreFlowVersion = async (req, res) => {
    try {
        const flow = await Flow.findById(req.params.id);

        if (!flow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        // Check permission
        if (flow.createdBy.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only the owner can restore versions'
            });
        }

        const versionNumber = parseInt(req.params.versionNumber);
        const version = flow.versions.find(v => v.versionNumber === versionNumber);

        if (!version) {
            return res.status(404).json({
                success: false,
                message: 'Version not found'
            });
        }

        flow.nodes = version.nodes;
        flow.edges = version.edges;
        flow.lastEditedBy = req.user._id;

        await flow.save();

        res.status(200).json({
            success: true,
            message: 'Flow restored to version ' + versionNumber,
            data: {
                flow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error restoring version',
            error: error.message
        });
    }
};

/**
 * @desc    Duplicate flow
 * @route   POST /api/flows/:id/duplicate
 * @access  Private
 */
export const duplicateFlow = async (req, res) => {
    try {
        const originalFlow = await Flow.findById(req.params.id);

        if (!originalFlow) {
            return res.status(404).json({
                success: false,
                message: 'Flow not found'
            });
        }

        const duplicatedFlow = await Flow.create({
            name: `${originalFlow.name} (Copy)`,
            description: originalFlow.description,
            nodes: originalFlow.nodes,
            edges: originalFlow.edges,
            viewport: originalFlow.viewport,
            tags: originalFlow.tags,
            createdBy: req.user._id,
            lastEditedBy: req.user._id
        });

        const populatedFlow = await Flow.findById(duplicatedFlow._id)
            .populate('createdBy', 'name email avatar');

        res.status(201).json({
            success: true,
            message: 'Flow duplicated successfully',
            data: {
                flow: populatedFlow
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Error duplicating flow',
            error: error.message
        });
    }
};
