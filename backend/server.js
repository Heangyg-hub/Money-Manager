require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const express = require('express');
const cors = require('cors');
const connectDB = require('./Config/appConfig');
const apiRoutes = require('./routes/apiRoute');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Routes
app.use('/api', apiRoutes);
app.use('/', apiRoutes); // Fallback for Vercel experimental services which may strip the /api prefix

// Start Server
if (process.env.NODE_ENV !== 'production' && require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;