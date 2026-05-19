const mongoose = require('mongoose');

const GoalSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    targetAmount: { type: Number, required: true },
    currentAmount: { type: Number, default: 0 },
    icon: { type: String, default: '🎯' },
    currency: { type: String, default: 'USD' },
    targetDate: { type: String },
    image: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Goal', GoalSchema);
