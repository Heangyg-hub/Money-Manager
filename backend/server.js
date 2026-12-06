require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const express = require('express');
const cors = require('cors');
const connectDB = require('./Config/appConfig');
const apiRoutes = require('./routes/apiRoute');
const authRoutes = require('./routes/authRoute');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

const mongoose = require('mongoose');

// Connect to MongoDB
connectDB();

// Middleware
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.length === 0) {
            return callback(null, true);
        }
        const normalized = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalized)) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
}));
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Health check & keep-alive endpoint (supports cron-job.org GET & HEAD)
const healthHandler = async (req, res) => {
    const isConnected = mongoose.connection.readyState === 1;
    if (isConnected && mongoose.connection.db) {
        try {
            await mongoose.connection.db.admin().ping();
        } catch {
            // Ignore transient ping errors during keep-alive
        }
    }
    if (req.method === 'HEAD') {
        return res.status(200).end();
    }
    res.status(200).json({
        status: 'ok',
        service: 'money-manager-api',
        database: isConnected ? 'connected' : 'disconnected',
        dbState: mongoose.connection.readyState,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
    });
};
app.get(['/api/health', '/health'], healthHandler);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api', apiRoutes);
app.use('/auth', authRoutes); // Fallback for Vercel
app.use('/', apiRoutes);      // Fallback for Vercel

// Start Server (when executed directly, e.g., locally or on Render; skipped when imported by api/index.cjs)
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;