const mongoose = require('mongoose');
const migrateLegacyData = require('./migrate');

const connectDB = async () => {
    try {
        const uri = process.env.MongoDB_URI_Money || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/Manage_Money';
        await mongoose.connect(uri);
        console.log('MongoDB Connected to Manage_Money database...');
        // Run database migration to ensure legacy data has a userId
        await migrateLegacyData();
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        // Do not process.exit(1) in a serverless environment
    }
};

module.exports = connectDB;