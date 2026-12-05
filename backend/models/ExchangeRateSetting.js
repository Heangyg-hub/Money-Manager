const mongoose = require('mongoose');

const ExchangeRateSettingSchema = new mongoose.Schema({
    key: { type: String, default: 'global', unique: true },
    useCustomRate: { type: Boolean, default: false },
    customBuyRate: { type: Number, default: 0 },   // Bank Buy (USD -> KHR)
    customSellRate: { type: Number, default: 0 },  // Bank Sell (KHR -> USD)
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('ExchangeRateSetting', ExchangeRateSettingSchema);
