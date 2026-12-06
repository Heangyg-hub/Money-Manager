const UserPayrollState = require('../models/UserPayrollState');
const SalaryInfo = require('../models/SalaryInfo');
const { rebuildSnapshot } = require('./PeriodSnapshotController');
const {
    buildPeriodKey,
    getActivePayPeriod,
    listUnclaimedPeriodKeys,
    periodLabelFor,
    periodMetaForDate,
    resolveTodayDate,
} = require('../utils/payPeriod');

async function getSalaryForUser(userId) {
    const info = await SalaryInfo.findOne({ userId }).sort({ createdAt: -1 });
    return info || { salary: 0, currency: 'USD', symbol: '$', payrollType: 'monthly' };
}

function paycheckAmount(monthlySalary, payrollType) {
    const monthly = Number(monthlySalary) || 0;
    return payrollType === 'bimonthly' ? monthly / 2 : monthly;
}

/** GET /api/payroll/claim-status */
exports.getClaimStatus = async (req, res) => {
    try {
        const salaryInfo = await getSalaryForUser(req.user.id);
        const payrollType = salaryInfo.payrollType || 'monthly';
        const payDays = { payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 };
        const state = await UserPayrollState.findOne({ userId: req.user.id });
        const lastClaimedPeriodKey = state?.lastClaimedPeriodKey || '';

        const viewYear = req.query.viewYear != null ? Number(req.query.viewYear) : null;
        const viewMonth = req.query.viewMonth != null ? Number(req.query.viewMonth) : null;
        const viewPeriod = req.query.viewBimonthlyPeriod || null;
        let viewedKey = null;
        if (viewYear != null && viewMonth != null) {
            viewedKey =
                payrollType === 'bimonthly'
                    ? buildPeriodKey(viewYear, viewMonth, payrollType, viewPeriod || 'A')
                    : buildPeriodKey(viewYear, viewMonth, payrollType);
        }

        const today = resolveTodayDate(req.query.today);
        const meta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, viewedKey, payDays);
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);

        res.json({
            ...meta,
            lastClaimedPeriodKey,
            paycheck,
            symbol: salaryInfo.symbol || '$',
            currency: salaryInfo.currency || 'USD',
            monthlySalary: Number(salaryInfo.salary) || 0,
            payrollType,
            payDay1: payDays.payDay1 || 10,
            payDay2: payDays.payDay2 || 25,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/** POST /api/payroll/claim — archive viewed period, start active period fresh */
exports.claimSalary = async (req, res) => {
    try {
        const salaryInfo = await getSalaryForUser(req.user.id);
        const payrollType = salaryInfo.payrollType || 'monthly';
        const payDays = { payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 };
        const today = resolveTodayDate(req.body.today);
        const active = getActivePayPeriod(payrollType, today, payDays);
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);

        const state = await UserPayrollState.findOne({ userId: req.user.id });
        const lastClaimedPeriodKey = state?.lastClaimedPeriodKey || '';
        const claimMeta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, active.periodKey, payDays);
        if (!claimMeta.canClaim) {
            return res.status(400).json({
                message: claimMeta.noticeMessage || 'Salary claim is not available yet.',
            });
        }

        const viewYear = req.body.viewYear != null ? Number(req.body.viewYear) : active.year;
        const viewMonth = req.body.viewMonth != null ? Number(req.body.viewMonth) : active.month;
        const viewPeriod = req.body.viewBimonthlyPeriod || active.bimonthlyPeriod || 'A';

        const viewedPeriodKey =
            payrollType === 'bimonthly'
                ? buildPeriodKey(viewYear, viewMonth, payrollType, viewPeriod)
                : buildPeriodKey(viewYear, viewMonth, payrollType);

        const periodsToClose = listUnclaimedPeriodKeys(
            payrollType,
            lastClaimedPeriodKey,
            active.periodKey,
        );

        const snapshotKeys = new Set(periodsToClose);
        if (viewedPeriodKey) snapshotKeys.add(viewedPeriodKey);

        for (const key of snapshotKeys) {
            await rebuildSnapshot(key, req.user.id);
        }

        await UserPayrollState.findOneAndUpdate(
            { userId: req.user.id },
            {
                lastClaimedPeriodKey: active.periodKey,
                lastClaimedAt: new Date(),
            },
            { upsert: true, returnDocument: 'after' },
        );

        res.json({
            message: 'Salary claimed — new pay period started',
            canClaim: false,
            lastClaimedPeriodKey: active.periodKey,
            activePeriod: active,
            archivedPeriodKey: viewedPeriodKey !== active.periodKey ? viewedPeriodKey : null,
            paycheck,
            symbol: salaryInfo.symbol || '$',
            periodLabel: periodLabelFor(
                payrollType,
                active.year,
                active.month,
                active.bimonthlyPeriod,
                payDays,
            ),
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
