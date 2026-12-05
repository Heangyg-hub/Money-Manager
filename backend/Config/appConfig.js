const mongoose = require('mongoose');
const migrateLegacyData = require('./migrate');

function deriveDevUri(baseUri) {
    if (!baseUri) return 'mongodb://127.0.0.1:27017/manage_money_dev';
    try {
        const parsed = new URL(baseUri);
        const dbName = parsed.pathname.replace(/^\/+/, '');
        if (!dbName) {
            parsed.pathname = '/manage_money_dev';
        } else if (/_prod$/i.test(dbName)) {
            parsed.pathname = `/${dbName.replace(/_prod$/i, '_dev')}`;
        } else {
            parsed.pathname = `/${dbName.replace(/_dev$/i, '')}_dev`;
        }
        return parsed.toString();
    } catch {
        return 'mongodb://127.0.0.1:27017/manage_money_dev';
    }
}

const connectDB = async () => {
    try {
        const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
        const prodUri = process.env.MongoDB_URI_Money || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/Manage_Money';
        const devUri = process.env.MONGODB_URI_DEV || process.env.MongoDB_URI_Money_Dev || deriveDevUri(prodUri);
        const uri = isProd ? prodUri : devUri;

        await mongoose.connect(uri);
        console.log(`MongoDB Connected (${isProd ? 'production' : 'development'} -> ${mongoose.connection.name})...`);
        // Run database migration to ensure legacy data has a userId
        await migrateLegacyData();
    } catch (err) {
        console.error('MongoDB connection error:', err.message);
        // Do not process.exit(1) in a serverless environment
    }
};

module.exports = connectDB;