const mongoose = require('mongoose');

/** Stores every claimed salary record (early, on_time, delayed) in its own collection. */
const HistoryClaimSalarySchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    periodKey: { type: String, required: true },
    periodLabel: { type: String, default: '' },
    amount: { type: Number, default: 0, min: 0 },
    expectedAmount: { type: Number, default: 0, min: 0 },
    isCustomAmount: { type: Boolean, default: false },
    note: { type: String, default: '', trim: true, maxlength: 120 },
    symbol: { type: String, default: '$' },
    currency: { type: String, default: 'USD' },
    actualPayDate: { type: String, default: '' },
    claimType: { type: String, enum: ['on_time', 'early', 'delayed'], default: 'on_time' },
    claimedAt: { type: Date, default: Date.now },
}, {
    timestamps: true,
    collection: 'history_claim_salary',
});

HistoryClaimSalarySchema.index({ userId: 1, claimedAt: -1 });
HistoryClaimSalarySchema.index({ userId: 1, periodKey: 1 }, { unique: true });

module.exports = mongoose.model('HistoryClaimSalary', HistoryClaimSalarySchema);
