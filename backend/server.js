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

// Health check endpoint for diagnostics
const healthHandler = (req, res) => {
    res.json({
        status: 'ok',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        dbState: mongoose.connection.readyState,
        env: {
            MongoDB_URI_Money: !!process.env.MongoDB_URI_Money,
            MONGODB_URI: !!process.env.MONGODB_URI,
            JWT_SECRET: !!process.env.JWT_SECRET
        }
    });
};
app.get('/api/health', healthHandler);
app.get('/health', healthHandler);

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