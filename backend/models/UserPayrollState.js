const mongoose = require('mongoose');

const ClaimHistoryEntrySchema = new mongoose.Schema({
    periodKey: { type: String, required: true },
    periodLabel: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    symbol: { type: String, default: '$' },
    currency: { type: String, default: 'USD' },
    actualPayDate: { type: String, default: '' },
    claimType: { type: String, enum: ['on_time', 'early', 'delayed'], default: 'on_time' },
    claimedAt: { type: Date, default: Date.now },
}, { _id: false });

/** Tracks which pay period the user last claimed (salary received), including early & delayed states. */
const UserPayrollStateSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    lastClaimedPeriodKey: { type: String, default: '' },
    lastClaimedAt: { type: Date },
    earlyClaimedForPeriodKey: { type: String, default: '' },
    earlyClaimedAt: { type: Date },
    actualPayDate: { type: String, default: '' },
    delayedPeriodKey: { type: String, default: '' },
    delayedMarkedAt: { type: Date },
    claimHistory: { type: [ClaimHistoryEntrySchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('UserPayrollState', UserPayrollStateSchema);
