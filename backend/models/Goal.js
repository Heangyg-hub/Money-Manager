const mongoose = require('mongoose');

const GoalSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    id: { type: Number, unique: true, sparse: true },
    name: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 0.01 },
    savedAmount: { type: Number, default: 0, min: 0 },
    currentAmount: { type: Number, default: 0, min: 0 },
    points: { type: Number, default: 0, min: 0 },
    streak: {
        current: { type: Number, default: 0 },
        best: { type: Number, default: 0 },
        lastPlacedDay: { type: String, default: null }
    },
    milestonesReached: {
        type: [Number],
        default: []
    },
    status: {
        type: String,
        enum: ['active', 'completed'],
        default: 'active'
    },
    icon: { type: String, default: '🎯' },
    currency: { type: String, default: 'USD' },
    themeId: { type: String, default: 'classic' },
    targetDate: { type: String },
    image: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Goal', GoalSchema);
