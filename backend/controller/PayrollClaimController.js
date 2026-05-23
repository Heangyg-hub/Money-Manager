const UserPayrollState = require('../models/UserPayrollState');
const SalaryInfo = require('../models/SalaryInfo');
const { rebuildSnapshot } = require('./PeriodSnapshotController');
const {
    buildPeriodKey,
    getActivePayPeriod,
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
        const meta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, viewedKey);
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);

        res.json({
            ...meta,
            lastClaimedPeriodKey,
            paycheck,
            symbol: salaryInfo.symbol || '$',
            currency: salaryInfo.currency || 'USD',
            monthlySalary: Number(salaryInfo.salary) || 0,
            payrollType,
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
        const today = resolveTodayDate(req.body.today);
        const active = getActivePayPeriod(payrollType, today);
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);

        const viewYear = req.body.viewYear != null ? Number(req.body.viewYear) : active.year;
        const viewMonth = req.body.viewMonth != null ? Number(req.body.viewMonth) : active.month;
        const viewPeriod = req.body.viewBimonthlyPeriod || active.bimonthlyPeriod || 'A';

        const viewedPeriodKey =
            payrollType === 'bimonthly'
                ? buildPeriodKey(viewYear, viewMonth, payrollType, viewPeriod)
                : buildPeriodKey(viewYear, viewMonth, payrollType);

        if (viewedPeriodKey !== active.periodKey) {
            await rebuildSnapshot(viewedPeriodKey, req.user.id);
        }

        await rebuildSnapshot(active.periodKey, req.user.id);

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
            ),
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
