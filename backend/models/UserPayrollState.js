const mongoose = require('mongoose');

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
}, { timestamps: true });

module.exports = mongoose.model('UserPayrollState', UserPayrollStateSchema);
