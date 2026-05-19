const CurrencyBank = require('../models/CurrencyBank');

const CurrencyBankController = {
    // GET all bank entries
    async getEntries(req, res) {
        try {
            const entries = await CurrencyBank.find({ userId: req.user.id }).sort({ date: -1 });
            res.json(entries);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    // POST — deposit leftover money into the bank
    async addEntry(req, res) {
        try {
            const data = req.body;
            const entry = new CurrencyBank({
                userId: req.user.id,
                id: data.id || Date.now(),
                label: data.label,
                amount: data.amount,
                transactionType: data.transactionType || 'deposit',
                walletCategory: data.walletCategory || 'general',
                fromCategory: data.fromCategory || '',
                toCategory: data.toCategory || '',
                originalAmount: data.originalAmount,
                originalCurrency: data.originalCurrency || 'USD',
                note: data.note || '',
                date: data.date,
                periodLabel: data.periodLabel || '',
                envelopeReturn: Boolean(data.envelopeReturn),
            });
            await entry.save();
            res.status(201).json(entry);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    },

    // PUT — update an entry
    async updateEntry(req, res) {
        try {
            const { id } = req.params;
            const updated = await CurrencyBank.findOneAndUpdate(
                { id: Number(id), userId: req.user.id },
                { $set: req.body },
                { returnDocument: 'after' }
            );
            if (!updated) return res.status(404).json({ error: 'Entry not found' });
            res.json(updated);
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    },

    // DELETE — withdraw / remove an entry
    async deleteEntry(req, res) {
        try {
            const { id } = req.params;
            const deleted = await CurrencyBank.findOneAndDelete({ id: Number(id), userId: req.user.id });
            if (!deleted) return res.status(404).json({ error: 'Entry not found' });
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },
};

module.exports = CurrencyBankController;
