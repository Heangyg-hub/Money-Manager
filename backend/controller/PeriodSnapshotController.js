const PeriodSnapshot = require('../models/PeriodSnapshot');
const Expense = require('../models/Expense');
const SalaryInfo = require('../models/SalaryInfo');
const HistoryClaimSalary = require('../models/HistoryClaimSalary');
const { getPeriodBounds, periodLabelFor } = require('../utils/payPeriod');

function expensesInRange(expenses, periodStart, periodEnd, earlyClaim = null) {
    const earlyStart =
        earlyClaim?.claimType === 'early' && earlyClaim?.actualPayDate && earlyClaim.actualPayDate < periodStart
            ? earlyClaim.actualPayDate
            : null;
    const earlyClaimedAtMs = earlyClaim?.claimedAt ? new Date(earlyClaim.claimedAt).getTime() : NaN;

    return expenses.filter((e) => {
        if (!e.date) return false;
        const d = String(e.date).slice(0, 10);
        if (d >= periodStart && d <= periodEnd) return true;
        if (earlyStart && d >= earlyStart && d < periodStart) {
            if (d === earlyStart && Number.isFinite(earlyClaimedAtMs) && e.createdAt) {
                const expCreatedMs = new Date(e.createdAt).getTime();
                if (Number.isFinite(expCreatedMs)) return expCreatedMs >= earlyClaimedAtMs;
            }
            return true;
        }
        return false;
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

        const payDays = { payDay1: salaryInfo?.payDay1, payDay2: salaryInfo?.payDay2 };
        const formatIso = (d) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

        let periodLabel, periodStart, periodEnd;
        if (periodType === 'A' || periodType === 'B') {
            const bounds = getPeriodBounds('bimonthly', year, month, periodType, payDays);
            periodLabel = periodLabelFor('bimonthly', year, month, periodType, payDays);
            periodStart = formatIso(bounds.start);
            periodEnd = formatIso(bounds.end);
        } else {
            const bounds = getPeriodBounds('monthly', year, month);
            periodLabel = periodLabelFor('monthly', year, month);
            periodStart = formatIso(bounds.start);
            periodEnd = formatIso(bounds.end);
        }

        const existing = await PeriodSnapshot.findOne({ periodKey, userId });
        const claimed = await HistoryClaimSalary.findOne({ periodKey, userId }).lean();
        const allExpenses = await Expense.find({ userId });
        const expenses = expensesInRange(allExpenses, periodStart, periodEnd, claimed);

        const needsSpent = expenses.filter((e) => e.type === 'needs').reduce((s, e) => s + e.amount, 0);
        const wantsSpent = expenses.filter((e) => e.type === 'wants').reduce((s, e) => s + e.amount, 0);
        const savingsSpent = expenses.filter((e) => e.type === 'savings').reduce((s, e) => s + e.amount, 0);
        const totalSpent = needsSpent + wantsSpent + savingsSpent;

        const claimedAmount = Number(claimed?.amount) || 0;
        const salary =
            claimedAmount > 0
                ? claimedAmount
                : existing?.salary > 0 && paycheckForPeriod <= 0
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
