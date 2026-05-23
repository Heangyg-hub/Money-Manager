const mongoose = require('mongoose');

/** Tracks which pay period the user last claimed (salary received). */
const UserPayrollStateSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    lastClaimedPeriodKey: { type: String, default: '' },
    lastClaimedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('UserPayrollState', UserPayrollStateSchema);
