const mongoose = require('mongoose');

const DepositSchema = new mongoose.Schema({
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Goal', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    depositedAt: { type: Date, default: Date.now },
    placed: { type: Boolean, default: false },
    placedAt: { type: Date, default: null },
    pointsAwarded: { type: Number, default: 0 },
    fundingSource: {
        type: String,
        enum: ['savings', 'wants', 'needs', 'external'],
        default: 'external'
    },
    note: { type: String, default: '', trim: true, maxlength: 120 },
    expenseId: { type: Number, default: null }
});

DepositSchema.index({ goalId: 1, placed: 1, depositedAt: 1 });

module.exports = mongoose.model('Deposit', DepositSchema);
