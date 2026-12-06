const mongoose = require('mongoose');

const CurrencyBankSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    id: { type: Number, required: true, unique: true },
    label: { type: String, required: true },          // e.g. "Period A savings"
    amount: { type: Number, required: true },          // USD amount deposited
    transactionType: {
        type: String,
        enum: ['deposit', 'withdraw', 'transfer'],
        default: 'deposit'
    },
    walletCategory: {
        type: String,
        enum: ['needs', 'wants', 'savings', 'general'],
        default: 'general'
    },
    fromCategory: {
        type: String,
        enum: ['needs', 'wants', 'savings', 'general', ''],
        default: ''
    },
    toCategory: {
        type: String,
        enum: ['needs', 'wants', 'savings', 'general', ''],
        default: ''
    },
    originalAmount: { type: Number },
    originalCurrency: { type: String, default: 'USD' },
    note: { type: String, default: '' },               // optional user note
    date: { type: String, required: true },            // ISO date string
    periodLabel: { type: String, default: '' },        // e.g. "Period A (10th–24th)"
    /** When true on a withdraw, reduces period "deposited" so funds count again toward spending. */
    envelopeReturn: { type: Boolean, default: false },
    /** Used to notify the recipient when another user sends money via QR. */
    seenByRecipient: { type: Boolean, default: true },
    /** P2P QR transfer confirmation status for recipient ('pending' | 'accepted' | 'rejected'). */
    transferStatus: {
        type: String,
        enum: ['pending', 'accepted', 'rejected'],
        default: 'accepted'
    },
    /** Original sender metadata so a rejected QR transfer can be refunded to the sender's bank. */
    senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    senderWalletCategory: {
        type: String,
        enum: ['needs', 'wants', 'savings', 'general', ''],
        default: ''
    },
}, { timestamps: true });

module.exports = mongoose.model('CurrencyBank', CurrencyBankSchema);
