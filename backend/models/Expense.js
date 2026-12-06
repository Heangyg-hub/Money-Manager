const mongoose = require('mongoose');

const ExpenseSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    id: { type: Number, required: true, unique: true },
    desc: { type: String, required: true },
    amount: { type: Number, required: true },
    originalAmount: { type: Number },
    originalCurrency: { type: String },
    bankName: { type: String, default: '' },
    exchangeRateUsed: { type: Number, default: 0 },
    category: { type: String, required: true },
    categoryLabel: { type: String },
    categoryIcon: { type: String },
    type: { type: String }, // 'needs', 'wants', 'savings'
    date: { type: String, required: true },
    // Reporting fields — stamped at creation time
    month: { type: Number },          // 0-based (0 = Jan)
    year: { type: Number },
    periodLabel: { type: String },    // e.g. "Period A (10th–24th)"
}, { timestamps: true });

module.exports = mongoose.model('Expense', ExpenseSchema);
