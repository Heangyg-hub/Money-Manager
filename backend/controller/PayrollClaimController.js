const UserPayrollState = require('../models/UserPayrollState');
const HistoryClaimSalary = require('../models/HistoryClaimSalary');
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

function resolveClaimedAmount(rawAmount, defaultPaycheck) {
    const expected = Math.round((Number(defaultPaycheck) || 0) * 100) / 100;
    if (rawAmount === undefined || rawAmount === null || rawAmount === '') {
        return { amount: expected, expectedAmount: expected, isCustomAmount: false };
    }
    const parsed = Number(rawAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return { error: 'Please enter a valid salary amount greater than 0.' };
    }
    const amount = Math.round(parsed * 100) / 100;
    const isCustomAmount = Math.abs(amount - expected) > 0.005;
    return { amount, expectedAmount: expected, isCustomAmount };
}

/** One-time lazy migration of any legacy embedded UserPayrollState.claimHistory items into history_claim_salary. */
async function migrateLegacyClaimHistory(userId, stateDoc) {
    const raw = stateDoc?.toObject ? stateDoc.toObject() : stateDoc;
    const legacy = Array.isArray(raw?.claimHistory) ? raw.claimHistory : [];
    if (legacy.length === 0) return;

    for (const item of legacy) {
        if (!item?.periodKey) continue;
        await HistoryClaimSalary.findOneAndUpdate(
            { userId, periodKey: item.periodKey },
            {
                $setOnInsert: {
                    userId,
                    periodKey: item.periodKey,
                    periodLabel: item.periodLabel || '',
                    amount: Number(item.amount || 0),
                    symbol: item.symbol || '$',
                    currency: item.currency || 'USD',
                    actualPayDate: item.actualPayDate || '',
                    claimType: item.claimType || 'on_time',
                    claimedAt: item.claimedAt || new Date(),
                },
            },
            { upsert: true },
        );
    }

    await UserPayrollState.updateOne(
        { userId },
        { $unset: { claimHistory: '' } },
        { strict: false },
    );
}

async function recordClaimHistory({
    userId,
    periodKey,
    periodLabel,
    amount,
    expectedAmount,
    isCustomAmount,
    note,
    symbol,
    currency,
    actualPayDate,
    claimType,
    claimedAt,
}) {
    return HistoryClaimSalary.findOneAndUpdate(
        { userId, periodKey },
        {
            $set: {
                periodLabel,
                amount,
                expectedAmount: expectedAmount ?? amount,
                isCustomAmount: Boolean(isCustomAmount),
                note: note || '',
                symbol,
                currency,
                actualPayDate,
                claimType,
                claimedAt,
            },
        },
        { upsert: true, returnDocument: 'after' },
    );
}

/** GET /api/payroll/claim-status */
exports.getClaimStatus = async (req, res) => {
    try {
        const salaryInfo = await getSalaryForUser(req.user.id);
        const payrollType = salaryInfo.payrollType || 'monthly';
        const payDays = { payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 };
        const state = await UserPayrollState.findOne({ userId: req.user.id }).lean();
        if (Array.isArray(state?.claimHistory) && state.claimHistory.length > 0) {
            await migrateLegacyClaimHistory(req.user.id, state);
        }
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

        const claimHistory = await HistoryClaimSalary.find({ userId: req.user.id })
            .sort({ claimedAt: -1 })
            .limit(100)
            .lean();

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
        const defaultPaycheck = paycheckAmount(salaryInfo.salary, payrollType);
        const resolved = resolveClaimedAmount(req.body?.amount, defaultPaycheck);
        if (resolved.error) {
            return res.status(400).json({ message: resolved.error });
        }
        const paycheck = resolved.amount;
        const { expectedAmount, isCustomAmount } = resolved;
        const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 120) : '';
        const isEarlyRequest = Boolean(req.body?.early);

        const state = await UserPayrollState.findOne({ userId: req.user.id }).lean();
        if (Array.isArray(state?.claimHistory) && state.claimHistory.length > 0) {
            await migrateLegacyClaimHistory(req.user.id, state);
        }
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
                },
                { upsert: true, returnDocument: 'after' },
            );

            await recordClaimHistory({
                userId: req.user.id,
                periodKey: target.periodKey,
                periodLabel: target.periodLabel,
                amount: paycheck,
                expectedAmount,
                isCustomAmount,
                note,
                symbol: salaryInfo.symbol || '$',
                currency: salaryInfo.currency || 'USD',
                actualPayDate: todayKey,
                claimType: 'early',
                claimedAt: now,
            });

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
                expectedPaycheck: expectedAmount,
                isCustomAmount,
                note,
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
            },
            { upsert: true, returnDocument: 'after' },
        );

        await recordClaimHistory({
            userId: req.user.id,
            periodKey: active.periodKey,
            periodLabel,
            amount: paycheck,
            expectedAmount,
            isCustomAmount,
            note,
            symbol: salaryInfo.symbol || '$',
            currency: salaryInfo.currency || 'USD',
            actualPayDate: todayKey,
            claimType,
            claimedAt: now,
        });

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
            expectedPaycheck: expectedAmount,
            isCustomAmount,
            note,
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

        const state = await UserPayrollState.findOne({ userId: req.user.id }).lean();
        if (Array.isArray(state?.claimHistory) && state.claimHistory.length > 0) {
            await migrateLegacyClaimHistory(req.user.id, state);
        }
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
