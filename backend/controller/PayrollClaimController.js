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
    toCalendarDateKey,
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
        const meta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, viewedKey, payDays, {
            earlyClaimedForPeriodKey: state?.earlyClaimedForPeriodKey || '',
            delayedPeriodKey: state?.delayedPeriodKey || '',
            actualPayDate: state?.actualPayDate || '',
        });
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);

        const claimHistory = Array.isArray(state?.claimHistory)
            ? [...state.claimHistory].reverse()
            : [];

        res.json({
            ...meta,
            lastClaimedPeriodKey,
            earlyClaimedForPeriodKey: state?.earlyClaimedForPeriodKey || '',
            delayedPeriodKey: state?.delayedPeriodKey || '',
            claimHistory,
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

/** POST /api/payroll/claim — archive viewed period, start active (or early next) period fresh */
exports.claimSalary = async (req, res) => {
    try {
        const salaryInfo = await getSalaryForUser(req.user.id);
        const payrollType = salaryInfo.payrollType || 'monthly';
        const payDays = { payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 };
        const today = resolveTodayDate(req.body.today);
        const todayKey = toCalendarDateKey(today);
        const active = getActivePayPeriod(payrollType, today, payDays);
        const paycheck = paycheckAmount(salaryInfo.salary, payrollType);
        const isEarlyRequest = Boolean(req.body?.early);

        const state = await UserPayrollState.findOne({ userId: req.user.id });
        const lastClaimedPeriodKey = state?.lastClaimedPeriodKey || '';
        const claimMeta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, active.periodKey, payDays, {
            earlyClaimedForPeriodKey: state?.earlyClaimedForPeriodKey || '',
            delayedPeriodKey: state?.delayedPeriodKey || '',
            actualPayDate: state?.actualPayDate || '',
        });

        const viewYear = req.body.viewYear != null ? Number(req.body.viewYear) : active.year;
        const viewMonth = req.body.viewMonth != null ? Number(req.body.viewMonth) : active.month;
        const viewPeriod = req.body.viewBimonthlyPeriod || active.bimonthlyPeriod || 'A';

        const viewedPeriodKey =
            payrollType === 'bimonthly'
                ? buildPeriodKey(viewYear, viewMonth, payrollType, viewPeriod)
                : buildPeriodKey(viewYear, viewMonth, payrollType);

        if (isEarlyRequest) {
            if (!claimMeta.canEarlyClaim || !claimMeta.earlyClaimTarget) {
                return res.status(400).json({
                    message: 'Early salary claim is only available within 3 days before your next pay date.',
                });
            }

            const target = claimMeta.earlyClaimTarget;
            const snapshotKeys = new Set([active.periodKey]);
            if (viewedPeriodKey && viewedPeriodKey !== target.periodKey) {
                snapshotKeys.add(viewedPeriodKey);
            }
            for (const key of snapshotKeys) {
                await rebuildSnapshot(key, req.user.id);
            }

            const now = new Date();
            await UserPayrollState.findOneAndUpdate(
                { userId: req.user.id },
                {
                    $set: {
                        lastClaimedPeriodKey: target.periodKey,
                        lastClaimedAt: now,
                        earlyClaimedForPeriodKey: target.periodKey,
                        earlyClaimedAt: now,
                        actualPayDate: todayKey,
                        delayedPeriodKey: '',
                    },
                    $push: {
                        claimHistory: {
                            $each: [{
                                periodKey: target.periodKey,
                                periodLabel: target.periodLabel,
                                amount: paycheck,
                                symbol: salaryInfo.symbol || '$',
                                currency: salaryInfo.currency || 'USD',
                                actualPayDate: todayKey,
                                claimType: 'early',
                                claimedAt: now,
                            }],
                            $slice: -36,
                        },
                    },
                },
                { upsert: true, returnDocument: 'after' },
            );

            return res.json({
                message: `Early salary claimed — ${target.periodLabel} started today`,
                canClaim: false,
                canEarlyClaim: false,
                isEarlyClaim: true,
                actualPayDate: todayKey,
                lastClaimedPeriodKey: target.periodKey,
                earlyClaimedForPeriodKey: target.periodKey,
                activePeriod: target,
                archivedPeriodKey: active.periodKey,
                paycheck,
                symbol: salaryInfo.symbol || '$',
                periodLabel: target.periodLabel,
            });
        }

        if (!claimMeta.canClaim) {
            return res.status(400).json({
                message: claimMeta.noticeMessage || 'Salary claim is not available yet.',
            });
        }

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

        const now = new Date();
        const wasDelayed =
            state?.delayedPeriodKey === active.periodKey ||
            today > new Date(active.payDate.getFullYear(), active.payDate.getMonth(), active.payDate.getDate());
        const claimType = wasDelayed ? 'delayed' : 'on_time';

        const periodLabel = periodLabelFor(
            payrollType,
            active.year,
            active.month,
            active.bimonthlyPeriod,
            payDays,
        );

        await UserPayrollState.findOneAndUpdate(
            { userId: req.user.id },
            {
                $set: {
                    lastClaimedPeriodKey: active.periodKey,
                    lastClaimedAt: now,
                    earlyClaimedForPeriodKey: '',
                    actualPayDate: todayKey,
                    delayedPeriodKey: '',
                },
                $push: {
                    claimHistory: {
                        $each: [{
                            periodKey: active.periodKey,
                            periodLabel,
                            amount: paycheck,
                            symbol: salaryInfo.symbol || '$',
                            currency: salaryInfo.currency || 'USD',
                            actualPayDate: todayKey,
                            claimType,
                            claimedAt: now,
                        }],
                        $slice: -36,
                    },
                },
            },
            { upsert: true, returnDocument: 'after' },
        );

        res.json({
            message: wasDelayed
                ? `Delayed salary claimed (${todayKey}) — new pay period started`
                : 'Salary claimed — new pay period started',
            canClaim: false,
            isEarlyClaim: false,
            claimType,
            actualPayDate: todayKey,
            lastClaimedPeriodKey: active.periodKey,
            activePeriod: active,
            archivedPeriodKey: viewedPeriodKey !== active.periodKey ? viewedPeriodKey : null,
            paycheck,
            symbol: salaryInfo.symbol || '$',
            periodLabel,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/** POST /api/payroll/delay — mark current payday as delayed so user can keep recording in previous period */
exports.markSalaryDelayed = async (req, res) => {
    try {
        const salaryInfo = await getSalaryForUser(req.user.id);
        const payrollType = salaryInfo.payrollType || 'monthly';
        const payDays = { payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 };
        const today = resolveTodayDate(req.body?.today);
        const active = getActivePayPeriod(payrollType, today, payDays);

        const state = await UserPayrollState.findOne({ userId: req.user.id });
        const lastClaimedPeriodKey = state?.lastClaimedPeriodKey || '';
        const claimMeta = periodMetaForDate(payrollType, lastClaimedPeriodKey, today, active.periodKey, payDays, {
            earlyClaimedForPeriodKey: state?.earlyClaimedForPeriodKey || '',
            delayedPeriodKey: state?.delayedPeriodKey || '',
            actualPayDate: state?.actualPayDate || '',
        });

        if (!claimMeta.canClaim) {
            return res.status(400).json({
                message: 'No pending salary to mark as delayed right now.',
            });
        }

        await UserPayrollState.findOneAndUpdate(
            { userId: req.user.id },
            {
                $set: {
                    delayedPeriodKey: active.periodKey,
                    delayedMarkedAt: new Date(),
                },
            },
            { upsert: true, returnDocument: 'after' },
        );

        res.json({
            message: `Marked ${active.periodLabel} as delayed — you can keep spending in your previous period until paid.`,
            delayedPeriodKey: active.periodKey,
            isDelayed: true,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
