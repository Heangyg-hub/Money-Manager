const mongoose = require('mongoose');

const BankRateSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    buyRate: { type: Number, default: 0 },   // Bank Buy (USD -> KHR)
    sellRate: { type: Number, default: 0 },  // Bank Sell (KHR -> USD)
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
}, { _id: true });

const ExchangeRateSettingSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, default: null },
    key: { type: String, default: 'global' },
    useCustomRate: { type: Boolean, default: false },
    customBuyRate: { type: Number, default: 0 },   // Default Bank Buy (USD -> KHR)
    customSellRate: { type: Number, default: 0 },  // Default Bank Sell (KHR -> USD)
    banks: { type: [BankRateSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('ExchangeRateSetting', ExchangeRateSettingSchema);
