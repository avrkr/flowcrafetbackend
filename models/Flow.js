import mongoose from 'mongoose';

// Node schema for individual flow nodes
const nodeSchema = new mongoose.Schema({
    id: {
        type: String,
        required: true
    },
    type: {
        type: String,
        required: true,
        enum: ['start', 'action', 'decision', 'api', 'end', 'custom'],
        default: 'action'
    },
    position: {
        x: { type: Number, required: true },
        y: { type: Number, required: true }
    },
    data: {
        label: { type: String, default: '' },
        description: { type: String, default: '' },
        color: { type: String, default: '#3b82f6' },
        icon: { type: String, default: null },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
    },
    style: {
        width: { type: Number, default: 150 },
        height: { type: Number, default: 80 },
        backgroundColor: { type: String, default: '#ffffff' },
        borderColor: { type: String, default: '#3b82f6' },
        borderWidth: { type: Number, default: 2 }
    }
}, { _id: false });

// Edge/Connector schema
const edgeSchema = new mongoose.Schema({
    id: {
        type: String,
        required: true
    },
    source: {
        type: String,
        required: true
    },
    target: {
        type: String,
        required: true
    },
    sourceHandle: {
        type: String,
        default: null
    },
    targetHandle: {
        type: String,
        default: null
    },
    type: {
        type: String,
        enum: ['default', 'straight', 'step', 'smoothstep', 'custom'],
        default: 'default'
    },
    label: {
        type: String,
        default: ''
    },
    data: {
        condition: { type: String, default: '' },
        expression: { type: String, default: '' },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
    },
    animated: {
        type: Boolean,
        default: false
    },
    style: {
        stroke: { type: String, default: '#b1b1b7' },
        strokeWidth: { type: Number, default: 2 }
    }
}, { _id: false });

// Flow schema
const flowSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Flow name is required'],
        trim: true,
        minlength: [3, 'Flow name must be at least 3 characters'],
        maxlength: [100, 'Flow name cannot exceed 100 characters']
    },
    description: {
        type: String,
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters'],
        default: ''
    },
    nodes: {
        type: [nodeSchema],
        default: []
    },
    edges: {
        type: [edgeSchema],
        default: []
    },
    viewport: {
        x: { type: Number, default: 0 },
        y: { type: Number, default: 0 },
        zoom: { type: Number, default: 1 }
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    collaborators: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        permission: {
            type: String,
            enum: ['view', 'edit'],
            default: 'view'
        }
    }],
    version: {
        type: Number,
        default: 1
    },
    versions: [{
        versionNumber: { type: Number, required: true },
        nodes: { type: [nodeSchema], default: [] },
        edges: { type: [edgeSchema], default: [] },
        createdAt: { type: Date, default: Date.now },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        comment: { type: String, default: '' }
    }],
    tags: [{
        type: String,
        trim: true
    }],
    isPublic: {
        type: Boolean,
        default: false
    },
    thumbnail: {
        type: String,
        default: null
    },
    lastEditedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Indexes for better query performance
flowSchema.index({ createdBy: 1, updatedAt: -1 });
flowSchema.index({ name: 'text', description: 'text' });
flowSchema.index({ tags: 1 });

// Pre-save middleware to update the version
flowSchema.pre('save', function (next) {
    if (this.isModified('nodes') || this.isModified('edges')) {
        this.updatedAt = Date.now();

        // Auto-create version snapshot if nodes or edges changed
        if (this.isModified('nodes') || this.isModified('edges')) {
            const versionSnapshot = {
                versionNumber: this.version,
                nodes: this.nodes,
                edges: this.edges,
                createdAt: Date.now(),
                createdBy: this.lastEditedBy || this.createdBy,
                comment: 'Auto-saved version'
            };

            // Keep only last 10 versions
            if (this.versions.length >= 10) {
                this.versions.shift();
            }

            this.versions.push(versionSnapshot);
            this.version += 1;
        }
    }
    next();
});

// Method to validate flow (check for unreachable nodes, missing connections, etc.)
flowSchema.methods.validateFlow = function () {
    const errors = [];
    const warnings = [];

    // Check if there's at least one start node
    const startNodes = this.nodes.filter(node => node.type === 'start');
    if (startNodes.length === 0) {
        errors.push('Flow must have at least one start node');
    } else if (startNodes.length > 1) {
        warnings.push('Flow has multiple start nodes');
    }

    // Check if there's at least one end node
    const endNodes = this.nodes.filter(node => node.type === 'end');
    if (endNodes.length === 0) {
        warnings.push('Flow should have at least one end node');
    }

    // Check for orphaned nodes (nodes with no connections)
    const connectedNodeIds = new Set();
    this.edges.forEach(edge => {
        connectedNodeIds.add(edge.source);
        connectedNodeIds.add(edge.target);
    });

    const orphanedNodes = this.nodes.filter(node =>
        !connectedNodeIds.has(node.id) && node.type !== 'start' && node.type !== 'end'
    );

    if (orphanedNodes.length > 0) {
        warnings.push(`${orphanedNodes.length} orphaned node(s) found`);
    }

    // Check for decision nodes without proper branches
    const decisionNodes = this.nodes.filter(node => node.type === 'decision');
    decisionNodes.forEach(node => {
        const outgoingEdges = this.edges.filter(edge => edge.source === node.id);
        if (outgoingEdges.length < 2) {
            warnings.push(`Decision node "${node.data.label}" should have at least 2 outgoing connections`);
        }
    });

    return {
        isValid: errors.length === 0,
        errors,
        warnings
    };
};

// Method to export flow as JSON
flowSchema.methods.exportToJSON = function () {
    return {
        name: this.name,
        description: this.description,
        nodes: this.nodes,
        edges: this.edges,
        viewport: this.viewport,
        version: this.version,
        createdAt: this.createdAt,
        updatedAt: this.updatedAt,
        metadata: {
            tags: this.tags,
            nodeCount: this.nodes.length,
            edgeCount: this.edges.length
        }
    };
};

const Flow = mongoose.model('Flow', flowSchema);

export default Flow;
