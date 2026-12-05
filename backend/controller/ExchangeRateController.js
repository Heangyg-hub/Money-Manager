const ExchangeRateSetting = require('../models/ExchangeRateSetting');

exports.getExchangeRateSetting = async (req, res) => {
    try {
        let setting = await ExchangeRateSetting.findOne({ key: 'global' }).populate('updatedBy', 'username displayName');
        if (!setting) {
            setting = {
                key: 'global',
                useCustomRate: false,
                customBuyRate: 0,
                customSellRate: 0,
                updatedBy: null,
                updatedAt: null,
            };
        }
        res.json(setting);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.updateExchangeRateSetting = async (req, res) => {
    try {
        const { useCustomRate, customBuyRate, customSellRate } = req.body;
        const update = {
            updatedBy: req.user.id,
        };

        if (typeof useCustomRate === 'boolean') {
            update.useCustomRate = useCustomRate;
        }
        if (customBuyRate !== undefined) {
            const buy = Number(customBuyRate);
            if (!Number.isFinite(buy) || buy < 0) {
                return res.status(400).json({ message: 'Invalid Buy rate.' });
            }
            update.customBuyRate = buy;
        }
        if (customSellRate !== undefined) {
            const sell = Number(customSellRate);
            if (!Number.isFinite(sell) || sell < 0) {
                return res.status(400).json({ message: 'Invalid Sell rate.' });
            }
            update.customSellRate = sell;
        }

        const setting = await ExchangeRateSetting.findOneAndUpdate(
            { key: 'global' },
            { $set: update, $setOnInsert: { key: 'global' } },
            { upsert: true, returnDocument: 'after' }
        ).populate('updatedBy', 'username displayName');

        res.json(setting);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};
