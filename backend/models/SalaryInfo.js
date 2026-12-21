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
    // Period specificity
    month: { type: Number }, // 0-based
    year: { type: Number },
}, { timestamps: true });

module.exports = mongoose.model('SalaryInfo', SalaryInfoSchema);