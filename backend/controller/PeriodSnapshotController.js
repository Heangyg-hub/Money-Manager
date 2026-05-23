const PeriodSnapshot = require('../models/PeriodSnapshot');
const Expense = require('../models/Expense');
const SalaryInfo = require('../models/SalaryInfo');

function expensesInRange(expenses, periodStart, periodEnd) {
    return expenses.filter((e) => {
        if (!e.date) return false;
        const d = String(e.date).slice(0, 10);
        return d >= periodStart && d <= periodEnd;
    });
}

/**
 * Rebuild (upsert) a PeriodSnapshot for a given periodKey.
 * Called automatically after any expense create/update/delete.
 */
async function rebuildSnapshot(periodKey, userId) {
    if (!userId) {
        console.error('[PeriodSnapshot] Cannot rebuild snapshot: userId is required');
        return;
    }
    try {
        const parts = periodKey.split('-');
        const year = Number(parts[0]);
        const month = Number(parts[1]);
        const periodType = parts[2]; // 'A', 'B', or 'monthly'

        const salaryInfo = await SalaryInfo.findOne({ userId });
        const monthlySalary = Number(salaryInfo?.salary) || 0;
        const currency = salaryInfo?.currency || 'USD';
        const payrollType = salaryInfo?.payrollType || 'monthly';

        const isBimonthlyPayroll = payrollType === 'bimonthly';
        const isMonthlyKey = periodType === 'monthly';

        // Skip orphan monthly snapshots for bi-monthly users (legacy / mistaken keys)
        if (isBimonthlyPayroll && isMonthlyKey) {
            await PeriodSnapshot.deleteOne({ periodKey, userId });
            return;
        }

        const paycheckForPeriod =
            isMonthlyKey || !isBimonthlyPayroll
                ? monthlySalary
                : monthlySalary / 2;

        let periodLabel, periodStart, periodEnd;
        if (periodType === 'A') {
            periodLabel = 'Period A (10th–24th)';
            periodStart = `${year}-${String(month + 1).padStart(2, '0')}-10`;
            periodEnd = `${year}-${String(month + 1).padStart(2, '0')}-24`;
        } else if (periodType === 'B') {
            const prevMonth = month === 0 ? 11 : month - 1;
            const prevYear = month === 0 ? year - 1 : year;
            periodLabel = 'Period B (25th–9th)';
            periodStart = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-25`;
            periodEnd = `${year}-${String(month + 1).padStart(2, '0')}-09`;
        } else {
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            periodLabel = `${new Date(year, month, 1).toLocaleString('en-US', { month: 'long' })} ${year}`;
            periodStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
            periodEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
        }

        const allExpenses = await Expense.find({ userId });
        const expenses = expensesInRange(allExpenses, periodStart, periodEnd);

        const needsSpent = expenses.filter((e) => e.type === 'needs').reduce((s, e) => s + e.amount, 0);
        const wantsSpent = expenses.filter((e) => e.type === 'wants').reduce((s, e) => s + e.amount, 0);
        const savingsSpent = expenses.filter((e) => e.type === 'savings').reduce((s, e) => s + e.amount, 0);
        const totalSpent = needsSpent + wantsSpent + savingsSpent;

        const existing = await PeriodSnapshot.findOne({ periodKey, userId });
        const salary =
            existing?.salary > 0 && paycheckForPeriod <= 0
                ? existing.salary
                : paycheckForPeriod;

        await PeriodSnapshot.findOneAndUpdate(
            { periodKey, userId },
            {
                userId,
                periodKey,
                month,
                year,
                periodLabel,
                payrollType,
                periodStart,
                periodEnd,
                salary,
                currency,
                needsBudget: salary * 0.5,
                wantsBudget: salary * 0.3,
                savingsBudget: salary * 0.2,
                needsSpent,
                wantsSpent,
                savingsSpent,
                totalSpent,
                expenseCount: expenses.length,
                remaining: salary - totalSpent,
                lastUpdated: new Date(),
            },
            { upsert: true, returnDocument: 'after' },
        );
    } catch (err) {
        console.error('[PeriodSnapshot] rebuild error:', err.message);
    }
}

/** GET /api/report/periods — list all snapshots, newest first */
exports.getPeriods = async (req, res) => {
    try {
        const salaryInfo = await SalaryInfo.findOne({ userId: req.user.id });
        const payrollType = salaryInfo?.payrollType || 'monthly';

        const keys = await PeriodSnapshot.find({ userId: req.user.id }).distinct('periodKey');
        await Promise.all(keys.map((key) => rebuildSnapshot(key, req.user.id)));

        const filter =
            payrollType === 'bimonthly'
                ? { userId: req.user.id, periodKey: { $not: /-monthly$/ } }
                : { userId: req.user.id };

        const snapshots = await PeriodSnapshot.find(filter).sort({
            year: -1,
            month: -1,
            createdAt: -1,
        });
        res.json(snapshots);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/** GET /api/report/periods/:periodKey — single snapshot */
exports.getPeriod = async (req, res) => {
    try {
        await rebuildSnapshot(req.params.periodKey, req.user.id);
        const snap = await PeriodSnapshot.findOne({
            periodKey: req.params.periodKey,
            userId: req.user.id,
        });
        if (!snap) return res.status(404).json({ message: 'Snapshot not found' });
        res.json(snap);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/** POST /api/report/periods/rebuild — manually trigger a rebuild for a periodKey */
exports.rebuildPeriod = async (req, res) => {
    try {
        const { periodKey } = req.body;
        if (!periodKey) return res.status(400).json({ message: 'periodKey required' });
        await rebuildSnapshot(periodKey, req.user.id);
        const snap = await PeriodSnapshot.findOne({ periodKey, userId: req.user.id });
        res.json(snap);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/** GET /api/report/trend — last 6 months summary */
exports.getTrend = async (req, res) => {
    try {
        const salaryInfo = await SalaryInfo.findOne({ userId: req.user.id });
        const payrollType = salaryInfo?.payrollType || 'monthly';
        const filter =
            payrollType === 'bimonthly'
                ? { userId: req.user.id, periodKey: { $not: /-monthly$/ } }
                : { userId: req.user.id };

        const snapshots = await PeriodSnapshot.find(filter)
            .sort({ year: -1, month: -1, createdAt: -1 })
            .limit(12);
        res.json(snapshots);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.rebuildSnapshot = rebuildSnapshot;
