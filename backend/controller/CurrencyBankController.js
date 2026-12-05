const CurrencyBank = require('../models/CurrencyBank');

function detectCategoryFallback(entry) {
    if (entry?.walletCategory && entry.walletCategory !== 'general') {
        return entry.walletCategory;
    }
    const text = `${entry?.label || ''} ${entry?.note || ''}`.toLowerCase();
    if (text.includes('needs')) return 'needs';
    if (text.includes('wants')) return 'wants';
    if (text.includes('savings') || text.includes('debt')) return 'savings';
    return 'general';
}

function computeServerWalletBalances(entries) {
    const acc = { needs: 0, wants: 0, savings: 0, general: 0 };
    for (const entry of entries) {
        const txType = entry.transactionType || 'deposit';
        const amount = Number(entry.amount) || 0;
        if (txType === 'transfer') {
            const from = entry.fromCategory || 'general';
            const to = entry.toCategory || 'general';
            if (from in acc) acc[from] -= amount;
            if (to in acc) acc[to] += amount;
            continue;
        }
        const rawCat = entry.walletCategory || detectCategoryFallback(entry);
        const cat = rawCat in acc ? rawCat : 'general';
        if (txType === 'deposit') {
            acc[cat] += amount;
        } else if (txType === 'withdraw') {
            acc[cat] -= amount;
        }
    }
    return {
        needs: Math.max(0, acc.needs),
        wants: Math.max(0, acc.wants),
        savings: Math.max(0, acc.savings),
        general: Math.max(0, acc.general),
    };
}

const WALLET_LABELS = {
    general: 'Life Vault',
    needs: 'Needs',
    wants: 'Wants',
    savings: 'Savings & Debt',
};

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

    // POST — deposit, transfer, or withdraw
    async addEntry(req, res) {
        try {
            const data = req.body;
            const amount = Number(data.amount);
            if (!Number.isFinite(amount) || amount <= 0) {
                return res.status(400).json({ error: 'Amount must be greater than 0.' });
            }

            const txType = data.transactionType || 'deposit';
            if (txType === 'transfer' || txType === 'withdraw') {
                const existing = await CurrencyBank.find({ userId: req.user.id });
                const balances = computeServerWalletBalances(existing);

                if (txType === 'transfer') {
                    const fromCat = data.fromCategory || 'general';
                    const toCat = data.toCategory || 'general';
                    if (fromCat === toCat) {
                        return res.status(400).json({ error: 'Source and destination wallets must be different.' });
                    }
                    const available = balances[fromCat] || 0;
                    if (amount > available + 0.0001) {
                        return res.status(400).json({
                            error: `Not enough balance in ${WALLET_LABELS[fromCat] || fromCat} wallet.`,
                        });
                    }
                } else if (txType === 'withdraw') {
                    const cat = data.walletCategory || 'general';
                    const available = balances[cat] || 0;
                    if (amount > available + 0.0001) {
                        return res.status(400).json({
                            error: `Not enough balance in ${WALLET_LABELS[cat] || cat} wallet.`,
                        });
                    }
                }
            }

            const entry = new CurrencyBank({
                userId: req.user.id,
                id: data.id || Date.now(),
                label: data.label,
                amount,
                transactionType: txType,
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
