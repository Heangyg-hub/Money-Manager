const Expense = require('../models/Expense');
const SalaryInfo = require('../models/SalaryInfo');
const CurrencyBank = require('../models/CurrencyBank');
const Goal = require('../models/Goal');
const PeriodSnapshot = require('../models/PeriodSnapshot');
const UserPayrollState = require('../models/UserPayrollState');
const User = require('../models/User');

const STORAGE_LIMIT_BYTES = 512 * 1024 * 1024;

function estimateDocBytes(doc) {
  if (!doc) return 0;
  return Buffer.byteLength(JSON.stringify(doc), 'utf8');
}

async function sumCollectionBytes(Model, userId) {
  const docs = await Model.find({ userId }).lean();
  return docs.reduce((sum, doc) => sum + estimateDocBytes(doc), 0);
}

exports.getStorageUsage = async (req, res) => {
  try {
    const userId = req.user.id;

    const [expenses, salary, bank, goals, periods, payroll, userDoc] = await Promise.all([
      sumCollectionBytes(Expense, userId),
      sumCollectionBytes(SalaryInfo, userId),
      sumCollectionBytes(CurrencyBank, userId),
      sumCollectionBytes(Goal, userId),
      sumCollectionBytes(PeriodSnapshot, userId),
      sumCollectionBytes(UserPayrollState, userId),
      User.findById(userId).lean(),
    ]);

    const profile = estimateDocBytes(userDoc);
    const usedBytes = expenses + salary + bank + goals + periods + payroll + profile;
    const limitBytes = STORAGE_LIMIT_BYTES;
    const percentUsed = limitBytes > 0 ? Math.min(100, (usedBytes / limitBytes) * 100) : 0;

    res.json({
      usedBytes,
      limitBytes,
      percentUsed: Math.round(percentUsed * 10) / 10,
      freeBytes: Math.max(0, limitBytes - usedBytes),
    });
  } catch (err) {
    console.error('Storage usage error:', err);
    res.status(500).json({ message: 'Failed to calculate storage usage.' });
  }
};
