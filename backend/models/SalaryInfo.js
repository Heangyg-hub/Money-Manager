const mongoose = require('mongoose');

const SalaryInfoSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    salary: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    symbol: { type: String, default: '$' },
    payrollType: { type: String, default: 'monthly' },
    showKHR: { type: Boolean, default: false },
    khrRate: { type: Number, default: 0 },
    // Period specificity
    month: { type: Number }, // 0-based
    year: { type: Number },
}, { timestamps: true });

module.exports = mongoose.model('SalaryInfo', SalaryInfoSchema);