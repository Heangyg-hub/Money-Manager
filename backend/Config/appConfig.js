const mongoose = require('mongoose');


const connectDB = async () => {
    try {
        const uri = process.env.MongoDB_URI_Money || 'mongodb://127.0.0.1:27017/Manage_Money';
        await mongoose.connect(uri);
        console.log('MongoDB Connected to Manage_Money database...');
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        // Do not process.exit(1) in a serverless environment
    }
};

module.exports = connectDB;