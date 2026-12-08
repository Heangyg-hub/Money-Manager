const mongoose = require('mongoose');

const DepositSchema = new mongoose.Schema({
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Goal', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    depositedAt: { type: Date, default: Date.now },
    placed: { type: Boolean, default: false },
    placedAt: { type: Date, default: null },
    pointsAwarded: { type: Number, default: 0 }
});

DepositSchema.index({ goalId: 1, placed: 1, depositedAt: 1 });

module.exports = mongoose.model('Deposit', DepositSchema);
