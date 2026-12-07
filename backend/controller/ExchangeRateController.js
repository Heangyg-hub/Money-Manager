const ExchangeRateSetting = require('../models/ExchangeRateSetting');

exports.getExchangeRateSetting = async (req, res) => {
    try {
        let setting = await ExchangeRateSetting.findOne({ userId: req.user.id });

        // First-time per-user fallback: seed from legacy global admin setting if present
        if (!setting) {
            const legacyGlobal = await ExchangeRateSetting.findOne({ key: 'global', userId: null });
            if (legacyGlobal) {
                setting = await ExchangeRateSetting.create({
                    userId: req.user.id,
                    key: `user:${req.user.id}`,
                    useCustomRate: Boolean(legacyGlobal.useCustomRate),
                    customBuyRate: Number(legacyGlobal.customBuyRate) || 0,
                    customSellRate: Number(legacyGlobal.customSellRate) || 0,
                    banks: Array.isArray(legacyGlobal.banks)
                        ? legacyGlobal.banks.map((b) => ({
                            name: b.name,
                            buyRate: Number(b.buyRate) || 0,
                            sellRate: Number(b.sellRate) || 0,
                            isActive: b.isActive !== false,
                            isDefault: Boolean(b.isDefault),
                        }))
                        : [],
                    updatedBy: req.user.id,
                });
            } else {
                setting = {
                    userId: req.user.id,
                    key: `user:${req.user.id}`,
                    useCustomRate: false,
                    customBuyRate: 0,
                    customSellRate: 0,
                    banks: [],
                    updatedBy: null,
                    updatedAt: null,
                };
            }
        } else if (
            (!setting.banks || setting.banks.length === 0) &&
            (setting.customBuyRate > 0 || setting.customSellRate > 0)
        ) {
            setting.banks = [
                {
                    name: 'Default Bank',
                    buyRate: Number(setting.customBuyRate) || 0,
                    sellRate: Number(setting.customSellRate) || 0,
                    isActive: true,
                    isDefault: true,
                },
            ];
            await setting.save();
        }
        res.json(setting);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.updateExchangeRateSetting = async (req, res) => {
    try {
        const { useCustomRate, customBuyRate, customSellRate, banks } = req.body;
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

        if (Array.isArray(banks)) {
            const sanitized = [];
            for (const b of banks) {
                const name = String(b?.name || '').trim();
                if (!name) {
                    return res.status(400).json({ message: 'Each bank must have a name.' });
                }
                const buyRate = Number(b?.buyRate) || 0;
                const sellRate = Number(b?.sellRate) || 0;
                if (!Number.isFinite(buyRate) || buyRate < 0 || !Number.isFinite(sellRate) || sellRate < 0) {
                    return res.status(400).json({ message: `Invalid rate for bank "${name}".` });
                }
                const item = {
                    name,
                    buyRate,
                    sellRate,
                    isActive: b?.isActive !== false,
                    isDefault: Boolean(b?.isDefault),
                };
                if (b?._id && /^[a-f\d]{24}$/i.test(String(b._id))) {
                    item._id = b._id;
                }
                sanitized.push(item);
            }

            // Ensure single default among active banks (if any exist)
            let hasDefault = false;
            for (const item of sanitized) {
                if (item.isDefault && item.isActive && !hasDefault) {
                    hasDefault = true;
                } else {
                    item.isDefault = false;
                }
            }
            if (!hasDefault) {
                const firstActive = sanitized.find((b) => b.isActive);
                if (firstActive) firstActive.isDefault = true;
            }

            update.banks = sanitized;
            const defaultBank = sanitized.find((b) => b.isDefault) || sanitized.find((b) => b.isActive);
            if (defaultBank) {
                update.customBuyRate = defaultBank.buyRate;
                update.customSellRate = defaultBank.sellRate;
            }
        }

        const setting = await ExchangeRateSetting.findOneAndUpdate(
            { userId: req.user.id },
            { $set: update, $setOnInsert: { userId: req.user.id, key: `user:${req.user.id}` } },
            { upsert: true, returnDocument: 'after' }
        );

        res.json(setting);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};
