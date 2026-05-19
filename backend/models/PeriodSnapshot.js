const mongoose = require('mongoose');

/**
 * PeriodSnapshot — stores a complete summary of a budget period.
 * Created automatically when an expense is added, updated every time
 * expenses change within the same period key.
 */
const PeriodSnapshotSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Period identity
    periodKey: { type: String, required: true }, // e.g. "2026-5-A" or "2026-5-monthly"
    month: { type: Number, required: true },   // 0-based
    year: { type: Number, required: true },
    periodLabel: { type: String },             // "Period A (10th–24th)" | "May 2026"
    payrollType: { type: String },             // 'bimonthly' | 'monthly'
    periodStart: { type: String },             // ISO date
    periodEnd: { type: String },               // ISO date

    // Salary snapshot — captured so reports stay accurate even after salary changes
    salary: { type: Number, default: 0 },      // paycheck amount for this period
    currency: { type: String, default: 'USD' },

    // 50/30/20 budgets
    needsBudget: { type: Number, default: 0 },
    wantsBudget: { type: Number, default: 0 },
    savingsBudget: { type: Number, default: 0 },

    // Actuals (updated whenever expenses change in this period)
    totalSpent: { type: Number, default: 0 },
    needsSpent: { type: Number, default: 0 },
    wantsSpent: { type: Number, default: 0 },
    savingsSpent: { type: Number, default: 0 },

    expenseCount: { type: Number, default: 0 },

    // Computed
    remaining: { type: Number, default: 0 },
    savedToBank: { type: Number, default: 0 }, // total deposited to CurrencyBank for this period

    lastUpdated: { type: Date, default: Date.now },
}, { timestamps: true });

PeriodSnapshotSchema.index({ periodKey: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('PeriodSnapshot', PeriodSnapshotSchema);
