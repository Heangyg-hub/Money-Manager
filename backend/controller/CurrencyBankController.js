const CurrencyBank = require('../models/CurrencyBank');
const Expense = require('../models/Expense');
const User = require('../models/User');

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

    // POST — peer-to-peer QR transfer between two users
    async p2pTransfer(req, res) {
        try {
            const {
                recipientUsername,
                amount,
                originalAmount,
                originalCurrency = 'USD',
                sourceWallet = 'general',
                note = '',
                date,
                allowPeriodSpend = false,
                periodMonth,
                periodYear,
                periodLabel = '',
            } = req.body;

            const numericAmount = Number(amount);
            if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
                return res.status(400).json({ error: 'Transfer amount must be greater than 0.' });
            }

            const cleanUsername = String(recipientUsername || '').trim().toLowerCase();
            if (!cleanUsername) {
                return res.status(400).json({ error: 'Recipient username is required.' });
            }

            const allowedWallets = ['general', 'needs', 'wants', 'savings'];
            const fromWallet = allowedWallets.includes(sourceWallet) ? sourceWallet : 'general';

            const escapedUsername = cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const [sender, recipient] = await Promise.all([
                User.findById(req.user.id).select('username displayName'),
                User.findOne({
                    username: { $regex: `^${escapedUsername}$`, $options: 'i' },
                    isActive: { $ne: false },
                }).select('_id username displayName'),
            ]);

            if (!recipient) {
                return res.status(404).json({ error: `Account "${cleanUsername}" not found or inactive.` });
            }
            if (String(recipient._id) === String(req.user.id)) {
                return res.status(400).json({ error: 'You cannot transfer to your own QR code.' });
            }

            const senderEntries = await CurrencyBank.find({ userId: req.user.id });
            const senderBalances = computeServerWalletBalances(senderEntries);
            const bankAvailable = senderBalances[fromWallet] || 0;
            const useBankWallet = bankAvailable + 0.0001 >= numericAmount;

            if (!useBankWallet && (fromWallet === 'general' || !allowPeriodSpend)) {
                return res.status(400).json({
                    error: `Not enough balance in ${WALLET_LABELS[fromWallet] || fromWallet} wallet (available: $${bankAvailable.toFixed(2)}).`,
                });
            }

            const now = Date.now();
            const isoDate = date || new Date().toISOString().slice(0, 10);
            const parsedDate = new Date(`${isoDate}T00:00:00`);
            const recipientName = recipient.displayName || recipient.username;
            const senderName = sender?.displayName || sender?.username || req.user.username || 'User';
            const cleanNote = String(note || '').trim();

            let sentEntry = null;
            let sentExpense = null;

            if (useBankWallet) {
                sentEntry = new CurrencyBank({
                    userId: req.user.id,
                    id: now,
                    label: `QR Transfer → ${recipientName}`,
                    amount: numericAmount,
                    transactionType: 'withdraw',
                    walletCategory: fromWallet,
                    originalAmount: Number(originalAmount) || numericAmount,
                    originalCurrency,
                    note: cleanNote || `Sent to @${recipient.username} via QR`,
                    date: isoDate,
                    periodLabel: '',
                });
                await sentEntry.save();
            } else {
                sentExpense = new Expense({
                    userId: req.user.id,
                    id: now,
                    desc: cleanNote ? `QR → ${recipientName}: ${cleanNote}` : `QR Transfer → ${recipientName}`,
                    amount: numericAmount,
                    originalAmount: Number(originalAmount) || numericAmount,
                    originalCurrency,
                    category: 'qr-transfer',
                    categoryLabel: 'QR Transfer',
                    categoryIcon: '📲',
                    type: fromWallet,
                    date: isoDate,
                    month: Number.isInteger(periodMonth) ? periodMonth : parsedDate.getMonth(),
                    year: Number.isInteger(periodYear) ? periodYear : parsedDate.getFullYear(),
                    periodLabel: periodLabel || '',
                });
                await sentExpense.save();
            }

            const receivedEntry = new CurrencyBank({
                userId: recipient._id,
                id: now + 1,
                label: `QR Received ← ${senderName}`,
                amount: numericAmount,
                transactionType: 'deposit',
                walletCategory: 'general', // Lands safely in recipient's Life Vault
                originalAmount: Number(originalAmount) || numericAmount,
                originalCurrency,
                note: cleanNote || `Received from @${sender?.username || 'user'} via QR`,
                date: isoDate,
                periodLabel: '',
                seenByRecipient: false,
                transferStatus: 'pending',
                senderUserId: req.user.id,
                senderWalletCategory: fromWallet,
            });

            try {
                await receivedEntry.save();
            } catch (err) {
                if (sentEntry) await CurrencyBank.deleteOne({ _id: sentEntry._id });
                if (sentExpense) await Expense.deleteOne({ _id: sentExpense._id });
                throw err;
            }

            res.status(201).json({
                sentEntry,
                sentExpense,
                recipient: {
                    username: recipient.username,
                    displayName: recipientName,
                },
            });
        } catch (err) {
            res.status(400).json({ error: err.message });
        }
    },

    // GET — QR received/sent history + unread received notifications
    async getQrNotifications(req, res) {
        try {
            const [bankItems, expenseItems] = await Promise.all([
                CurrencyBank.find({
                    userId: req.user.id,
                    label: { $regex: /^(QR (Received|Transfer|Refund)|Goal Refund)/i },
                }).sort({ createdAt: -1 }).limit(50),
                Expense.find({
                    userId: req.user.id,
                    category: 'qr-transfer',
                }).sort({ createdAt: -1 }).limit(50),
            ]);

            const normalized = [
                ...bankItems.map((b) => ({
                    id: b.id,
                    direction: /^(QR (Received|Refund)|Goal Refund)/i.test(b.label) ? 'received' : 'sent',
                    label: b.label,
                    amount: b.amount,
                    originalAmount: b.originalAmount,
                    originalCurrency: b.originalCurrency || 'USD',
                    walletCategory: b.walletCategory || 'general',
                    note: b.note || '',
                    date: b.date,
                    createdAt: b.createdAt,
                    seen: b.seenByRecipient !== false,
                    transferStatus: b.transferStatus || 'accepted',
                })),
                ...expenseItems.map((e) => ({
                    id: e.id,
                    direction: 'sent',
                    label: e.desc,
                    amount: e.amount,
                    originalAmount: e.originalAmount,
                    originalCurrency: e.originalCurrency || 'USD',
                    walletCategory: e.type || 'needs',
                    note: '',
                    date: e.date,
                    createdAt: e.createdAt,
                    seen: true,
                })),
            ].sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));

            const unreadItems = normalized.filter((i) => i.direction === 'received' && !i.seen);
            res.json({
                unreadCount: unreadItems.length,
                unreadItems,
                items: normalized,
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    // POST — mark QR received notifications as seen (keep pending confirmations unread)
    async markQrNotificationsSeen(req, res) {
        try {
            await CurrencyBank.updateMany(
                {
                    userId: req.user.id,
                    seenByRecipient: false,
                    transferStatus: { $ne: 'pending' },
                },
                { $set: { seenByRecipient: true } }
            );
            res.json({ success: true });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    // POST — recipient confirms (accept) or rejects a QR received transfer
    async respondToQrTransfer(req, res) {
        try {
            const entryId = Number(req.params.id);
            const rawAction = String(req.body?.action || '').trim().toLowerCase();
            if (!Number.isFinite(entryId) || (rawAction !== 'accept' && rawAction !== 'reject')) {
                return res.status(400).json({ error: 'Valid transfer id and action (accept or reject) are required.' });
            }

            const receivedEntry = await CurrencyBank.findOne({
                id: entryId,
                userId: req.user.id,
            });
            if (!receivedEntry) {
                return res.status(404).json({ error: 'Received transfer not found.' });
            }

            if (rawAction === 'accept') {
                receivedEntry.seenByRecipient = true;
                receivedEntry.transferStatus = 'accepted';
                await receivedEntry.save();
                return res.json({ success: true, action: 'accept', entry: receivedEntry });
            }

            if (receivedEntry.transferStatus === 'rejected') {
                return res.status(400).json({ error: 'This transfer has already been rejected.' });
            }

            let sender = null;
            if (receivedEntry.senderUserId) {
                sender = await User.findById(receivedEntry.senderUserId).select('_id username displayName');
            }
            if (!sender && receivedEntry.note) {
                const match = String(receivedEntry.note).match(/@([a-zA-Z0-9_.-]+)/);
                if (match && match[1]) {
                    const escaped = match[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    sender = await User.findOne({
                        username: { $regex: `^${escaped}$`, $options: 'i' },
                    }).select('_id username displayName');
                }
            }
            if (!sender) {
                return res.status(400).json({ error: 'Original sender account could not be resolved for refund.' });
            }

            const recipient = await User.findById(req.user.id).select('username displayName');
            const recipientName = recipient?.displayName || recipient?.username || req.user.username || 'Recipient';
            const refundWallet = ['general', 'needs', 'wants', 'savings'].includes(receivedEntry.senderWalletCategory)
                ? receivedEntry.senderWalletCategory
                : 'general';

            const refundEntry = new CurrencyBank({
                userId: sender._id,
                id: Date.now(),
                label: `QR Refund ← ${recipientName}`,
                amount: receivedEntry.amount,
                transactionType: 'deposit',
                walletCategory: refundWallet,
                originalAmount: receivedEntry.originalAmount || receivedEntry.amount,
                originalCurrency: receivedEntry.originalCurrency || 'USD',
                note: `Returned: rejected by @${recipient?.username || 'recipient'}`,
                date: new Date().toISOString().slice(0, 10),
                periodLabel: '',
                seenByRecipient: true,
                transferStatus: 'accepted',
            });
            await refundEntry.save();

            await CurrencyBank.deleteOne({ _id: receivedEntry._id });

            return res.json({
                success: true,
                action: 'reject',
                refundEntry,
                senderUsername: sender.username,
            });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },
};

module.exports = CurrencyBankController;
