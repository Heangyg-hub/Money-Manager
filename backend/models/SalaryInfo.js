const mongoose = require('mongoose');

const SalaryInfoSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    salary: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    symbol: { type: String, default: '$' },
    payrollType: { type: String, default: 'monthly' },
    payDay1: { type: Number, default: 10 },
    payDay2: { type: Number, default: 25 },
    showKHR: { type: Boolean, default: false },
    // Smart dual-rate system (live API rate vs stable custom rate)
    customKhrRate: { type: Number, default: 0 },   // legacy/fallback stable business rate e.g. 4100
    customBuyRate: { type: Number, default: 0 },   // bank Buy rate (USD -> KHR), used when paying KHR from USD
    customSellRate: { type: Number, default: 0 },  // bank Sell rate (KHR -> USD), used when paying USD from KHR
    useCustomRate: { type: Boolean, default: false }, // true = use custom, false = use live API
    // Period specificity
    month: { type: Number }, // 0-based
    year: { type: Number },
}, { timestamps: true });

module.exports = mongoose.model('SalaryInfo', SalaryInfoSchema);