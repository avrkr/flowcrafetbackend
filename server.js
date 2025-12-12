import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { Server } from 'socket.io';
import connectDB from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import flowRoutes from './routes/flowRoutes.js';
import aiRoutes from './routes/aiRoutes.js';

// Load environment variables
dotenv.config();

// Connect to database
connectDB();

// Initialize Express app
const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO for real-time collaboration
const io = new Server(httpServer, {
    cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true
    }
});

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
}));

// Body parser middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Compression middleware
app.use(compression());

// Logging middleware
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: {
        success: false,
        message: 'Too many requests from this IP, please try again later.'
    }
});

app.use('/api/', limiter);

// Health check route
app.get('/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/flows', flowRoutes);
app.use('/api/ai', aiRoutes);

// Root route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'FlowCraft API is running',
        version: '1.0.0',
        endpoints: {
            auth: '/api/auth',
            flows: '/api/flows',
            ai: '/api/ai',
            health: '/health',
            docs: '/api/docs'
        }
    });
});

// Socket.IO real-time collaboration
const activeFlows = new Map(); // flowId -> Set of socket IDs

io.on('connection', (socket) => {
    console.log(`✅ Client connected: ${socket.id}`);

    // Join a flow room
    socket.on('join-flow', (flowId) => {
        socket.join(flowId);

        if (!activeFlows.has(flowId)) {
            activeFlows.set(flowId, new Set());
        }
        activeFlows.get(flowId).add(socket.id);

        // Notify others in the room
        socket.to(flowId).emit('user-joined', {
            socketId: socket.id,
            activeUsers: activeFlows.get(flowId).size
        });

        console.log(`User ${socket.id} joined flow ${flowId}`);
    });

    // Leave a flow room
    socket.on('leave-flow', (flowId) => {
        socket.leave(flowId);

        if (activeFlows.has(flowId)) {
            activeFlows.get(flowId).delete(socket.id);

            if (activeFlows.get(flowId).size === 0) {
                activeFlows.delete(flowId);
            }
        }

        socket.to(flowId).emit('user-left', {
            socketId: socket.id,
            activeUsers: activeFlows.get(flowId)?.size || 0
        });

        console.log(`User ${socket.id} left flow ${flowId}`);
    });

    // Broadcast node changes
    socket.on('node-change', ({ flowId, nodes }) => {
        socket.to(flowId).emit('node-update', {
            nodes,
            updatedBy: socket.id
        });
    });

    // Broadcast edge changes
    socket.on('edge-change', ({ flowId, edges }) => {
        socket.to(flowId).emit('edge-update', {
            edges,
            updatedBy: socket.id
        });
    });

    // Broadcast cursor position
    socket.on('cursor-move', ({ flowId, position, user }) => {
        socket.to(flowId).emit('cursor-update', {
            socketId: socket.id,
            position,
            user
        });
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        // Remove from all active flows
        activeFlows.forEach((users, flowId) => {
            if (users.has(socket.id)) {
                users.delete(socket.id);

                if (users.size === 0) {
                    activeFlows.delete(flowId);
                } else {
                    io.to(flowId).emit('user-left', {
                        socketId: socket.id,
                        activeUsers: users.size
                    });
                }
            }
        });

        console.log(`❌ Client disconnected: ${socket.id}`);
    });
});

// 404 handler
app.use(notFound);

// Error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
    console.log(`
  ╔══════════════════════════════════════╗
  ║   🚀 FlowCraft Server Running        ║
  ║                                      ║
  ║   Environment: ${process.env.NODE_ENV?.padEnd(19) || 'development'.padEnd(19)}║
  ║   Port: ${PORT.toString().padEnd(28)}║
  ║   URL: http://localhost:${PORT.toString().padEnd(13)}║
  ╚══════════════════════════════════════╝
  `);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('❌ Unhandled Promise Rejection:', err);
    httpServer.close(() => process.exit(1));
});

export default app;
