const mongoose = require('mongoose');
const { z } = require('zod');
const Goal = require('../models/Goal');
const Deposit = require('../models/Deposit');
const Expense = require('../models/Expense');
const CurrencyBank = require('../models/CurrencyBank');
const User = require('../models/User');
const { rebuildSnapshot } = require('./PeriodSnapshotController');
const { computeGoalMetrics, computePlacementUpdate, getPhnomPenhDateString, getPreviousDayString } = require('../utils/goalLogic');
const {
    GOAL_COMPLETION_BONUS_POINTS,
    evaluateAutoUnlocks,
    evaluatePointsUnlock,
    validateGoalThemeSelection,
    buildThemesCatalogResponse
} = require('../utils/themeLogic');

const amountSchema = z.number()
    .finite()
    .positive('Amount must be greater than 0')
    .refine((val) => Math.abs(Math.round(val * 100) - val * 100) < 1e-6, {
        message: 'Amount can have at most 2 decimal places'
    });

const createDepositSchema = z.object({
    amount: z.preprocess((v) => (typeof v === 'string' ? Number(v) : v), amountSchema),
    fundingSource: z.enum(['savings', 'wants', 'needs', 'external']).optional().default('external'),
    note: z.string().trim().max(120).optional().default(''),
    date: z.string().optional(),
    month: z.number().int().min(0).max(11).optional(),
    year: z.number().int().optional(),
    periodLabel: z.string().optional(),
    currency: z.string().optional()
});

function toPeriodKey(expense) {
    if (expense.year == null || expense.month == null) return null;
    const label = expense.periodLabel || '';
    if (label.startsWith('Period A')) return `${expense.year}-${expense.month}-A`;
    if (label.startsWith('Period B')) return `${expense.year}-${expense.month}-B`;
    return `${expense.year}-${expense.month}-monthly`;
}

const createGoalSchema = z.object({
    id: z.number().optional(),
    name: z.string().trim().min(1, 'Goal name is required').max(120),
    targetAmount: z.preprocess((v) => (typeof v === 'string' ? Number(v) : v), amountSchema),
    targetDate: z.string().optional().nullable(),
    icon: z.string().optional(),
    currency: z.string().optional(),
    image: z.string().optional().nullable()
});

function buildGoalFilter(idParam, userId) {
    const orConditions = [];
    if (mongoose.isValidObjectId(idParam)) {
        orConditions.push({ _id: idParam });
    }
    const numericId = Number(idParam);
    if (Number.isFinite(numericId) && String(numericId) === String(idParam).trim()) {
        orConditions.push({ id: numericId });
    }
    if (orConditions.length === 0) return null;
    return {
        userId,
        ...(orConditions.length === 1 ? orConditions[0] : { $or: orConditions })
    };
}

function enrichGoal(goalDoc, counts = { pendingCount: 0, placedCount: 0 }) {
    const raw = goalDoc.toObject ? goalDoc.toObject() : { ...goalDoc };
    const metrics = computeGoalMetrics(raw);
    return {
        ...raw,
        id: raw.id ?? String(raw._id),
        themeId: raw.themeId || 'classic',
        savedAmount: metrics.savedAmount,
        currentAmount: metrics.savedAmount,
        displaySaved: metrics.displaySaved,
        progressPct: metrics.progressPct,
        remaining: metrics.remaining,
        daysLeft: metrics.daysLeft,
        perDay: metrics.perDay,
        perWeek: metrics.perWeek,
        pendingCount: counts.pendingCount || 0,
        placedCount: counts.placedCount || 0
    };
}

async function getDepositCountsForGoals(goalObjectIds, userId) {
    if (!goalObjectIds.length) return new Map();
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const rows = await Deposit.aggregate([
        { $match: { goalId: { $in: goalObjectIds }, userId: userObjectId } },
        {
            $group: {
                _id: { goalId: '$goalId', placed: '$placed' },
                count: { $sum: 1 }
            }
        }
    ]);
    const map = new Map();
    for (const row of rows) {
        const key = String(row._id.goalId);
        const entry = map.get(key) || { pendingCount: 0, placedCount: 0 };
        if (row._id.placed) entry.placedCount += row.count;
        else entry.pendingCount += row.count;
        map.set(key, entry);
    }
    return map;
}

exports.getGoals = async (req, res) => {
    try {
        const goals = await Goal.find({ userId: req.user.id }).sort({ createdAt: -1 });
        const countsMap = await getDepositCountsForGoals(goals.map((g) => g._id), req.user.id);
        const enriched = goals.map((g) => enrichGoal(g, countsMap.get(String(g._id))));
        res.json(enriched);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getGoalById = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const goal = await Goal.findOne(filter);
        if (!goal) return res.status(404).json({ message: 'Goal not found' });

        const countsMap = await getDepositCountsForGoals([goal._id], req.user.id);
        res.json(enrichGoal(goal, countsMap.get(String(goal._id))));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.addGoal = async (req, res) => {
    try {
        const parsed = createGoalSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid goal data' });
        }
        const data = parsed.data;
        const newGoal = new Goal({
            userId: req.user.id,
            id: data.id || Date.now(),
            name: data.name,
            targetAmount: Math.round(data.targetAmount * 100) / 100,
            savedAmount: 0,
            currentAmount: 0,
            icon: data.icon || '🎯',
            currency: data.currency || 'USD',
            targetDate: data.targetDate || undefined,
            image: data.image || undefined
        });
        const savedGoal = await newGoal.save();
        res.status(201).json(enrichGoal(savedGoal));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

exports.updateGoal = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const updateData = { ...req.body };
        delete updateData.themeId; // Theme changes must go through PATCH /api/goals/:id/theme
        if (updateData.currentAmount !== undefined && updateData.savedAmount === undefined) {
            updateData.savedAmount = updateData.currentAmount;
        }
        if (updateData.savedAmount !== undefined && updateData.currentAmount === undefined) {
            updateData.currentAmount = updateData.savedAmount;
        }

        const updatedGoal = await Goal.findOneAndUpdate(
            filter,
            updateData,
            { returnDocument: 'after' }
        );
        if (!updatedGoal) return res.status(404).json({ message: 'Goal not found' });

        const countsMap = await getDepositCountsForGoals([updatedGoal._id], req.user.id);
        res.json(enrichGoal(updatedGoal, countsMap.get(String(updatedGoal._id))));
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
};

exports.deleteGoal = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const deletedGoal = await Goal.findOneAndDelete(filter);
        if (!deletedGoal) return res.status(404).json({ message: 'Goal not found' });

        const unplacedDeposits = await Deposit.find({
            goalId: deletedGoal._id,
            userId: req.user.id,
            placed: false
        }).select('amount');

        const placedAmount = Math.max(
            0,
            Number(deletedGoal.savedAmount ?? deletedGoal.currentAmount ?? 0) || 0
        );
        const pendingAmount = unplacedDeposits.reduce(
            (sum, d) => sum + Math.max(0, Number(d.amount) || 0),
            0
        );
        const totalReturnAmount = Math.round((placedAmount + pendingAmount) * 100) / 100;

        await Deposit.deleteMany({ goalId: deletedGoal._id, userId: req.user.id });

        let refundEntry = null;
        if (totalReturnAmount > 0) {
            const isoDate = getPhnomPenhDateString(new Date());
            refundEntry = await CurrencyBank.create({
                userId: req.user.id,
                id: Date.now(),
                label: `Goal Refund ← ${deletedGoal.name}`,
                amount: totalReturnAmount,
                transactionType: 'deposit',
                walletCategory: 'general',
                originalAmount: totalReturnAmount,
                originalCurrency: deletedGoal.currency || 'USD',
                note: `Returned to Life Vault from deleted goal: ${deletedGoal.name}`,
                date: isoDate,
                periodLabel: '',
                seenByRecipient: true,
                transferStatus: 'accepted'
            });
        }

        res.json({
            message: 'Goal deleted',
            refundedAmount: totalReturnAmount,
            refundEntry
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.createDeposit = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const parsed = createDepositSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid deposit amount' });
        }

        const goal = await Goal.findOne(filter);
        if (!goal) return res.status(404).json({ message: 'Goal not found' });

        const amount = Math.round(parsed.data.amount * 100) / 100;
        const fundingSource = parsed.data.fundingSource || 'external';
        const note = parsed.data.note || '';

        let savedExpense = null;
        if (fundingSource === 'savings' || fundingSource === 'wants' || fundingSource === 'needs') {
            const now = new Date();
            const expDate = parsed.data.date || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            const expMonth = parsed.data.month ?? now.getMonth();
            const expYear = parsed.data.year ?? now.getFullYear();
            const expCurrency = parsed.data.currency || goal.currency || 'USD';
            const desc = note ? `Goal: ${goal.name} · ${note}` : `Goal: ${goal.name}`;

            savedExpense = await Expense.create({
                userId: req.user.id,
                id: Date.now(),
                desc,
                amount,
                originalAmount: amount,
                originalCurrency: expCurrency,
                category: 'goal-deposit',
                categoryLabel: 'Saving Goal',
                categoryIcon: goal.icon || '🎯',
                type: fundingSource,
                date: expDate,
                month: expMonth,
                year: expYear,
                periodLabel: parsed.data.periodLabel || ''
            });

            const key = toPeriodKey(savedExpense);
            if (key) rebuildSnapshot(key, req.user.id).catch(() => {});
        }

        const deposit = await Deposit.create({
            goalId: goal._id,
            userId: req.user.id,
            amount,
            placed: false,
            depositedAt: new Date(),
            fundingSource,
            note,
            expenseId: savedExpense ? savedExpense.id : null
        });

        res.status(201).json({ deposit, expense: savedExpense });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getDeposits = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const goal = await Goal.findOne(filter);
        if (!goal) return res.status(404).json({ message: 'Goal not found' });

        const query = { goalId: goal._id, userId: req.user.id };
        if (req.query.placed === 'true') query.placed = true;
        else if (req.query.placed === 'false') query.placed = false;

        const sort = req.query.placed === 'true' ? { placedAt: -1, depositedAt: -1 } : { depositedAt: 1 };
        let q = Deposit.find(query).sort(sort);

        const limit = Number(req.query.limit);
        if (Number.isInteger(limit) && limit > 0) {
            q = q.limit(Math.min(limit, 200));
        }

        const deposits = await q.exec();
        res.json({ deposits });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.placeDeposit = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const { depositId } = req.params;
        if (!mongoose.isValidObjectId(depositId)) {
            return res.status(400).json({ message: 'Invalid deposit id' });
        }

        const goal = await Goal.findOne(filter);
        if (!goal) return res.status(404).json({ message: 'Goal not found' });

        const now = new Date();
        // Atomic claim on { placed: false } prevents double-counting on concurrent or duplicate calls
        const claimed = await Deposit.findOneAndUpdate(
            { _id: depositId, goalId: goal._id, userId: req.user.id, placed: false },
            { $set: { placed: true, placedAt: now } },
            { returnDocument: 'before' }
        );

        if (!claimed) {
            const existing = await Deposit.findOne({
                _id: depositId,
                goalId: goal._id,
                userId: req.user.id
            });
            if (!existing) {
                return res.status(404).json({ message: 'Deposit not found' });
            }
            const countsMap = await getDepositCountsForGoals([goal._id], req.user.id);
            return res.json({
                goal: enrichGoal(goal, countsMap.get(String(goal._id))),
                deposit: existing,
                pointsAwarded: existing.pointsAwarded || 0,
                milestoneHit: null
            });
        }

        const update = computePlacementUpdate(goal, claimed.amount, now);
        const justCompleted = goal.status !== 'completed' && update.status === 'completed';
        const totalPointsAwarded = update.pointsAwarded + (justCompleted ? GOAL_COMPLETION_BONUS_POINTS : 0);

        const updatedDeposit = await Deposit.findOneAndUpdate(
            { _id: claimed._id },
            { $set: { pointsAwarded: totalPointsAwarded } },
            { returnDocument: 'after' }
        );

        const goalUpdateOps = {
            $set: {
                savedAmount: update.newSaved,
                currentAmount: update.newSaved,
                streak: update.nextStreak,
                status: update.status
            },
            $inc: { points: totalPointsAwarded }
        };
        if (update.newlyCrossed.length > 0) {
            goalUpdateOps.$addToSet = { milestonesReached: { $each: update.newlyCrossed } };
        }

        const updatedGoal = await Goal.findOneAndUpdate(
            { _id: goal._id, userId: req.user.id },
            goalUpdateOps,
            { returnDocument: 'after' }
        );

        // Sync user-level points, streak, saved money, and evaluate automatic theme unlocks
        const userDoc = await User.findById(req.user.id);
        let newlyUnlocked = [];
        let userPoints = 0;

        if (userDoc) {
            const today = getPhnomPenhDateString(now);
            const yesterday = getPreviousDayString(today);
            const prevUserStreak = userDoc.streak || { current: 0, best: 0, lastPlacedDay: null };

            let nextUserCurrent;
            if (prevUserStreak.lastPlacedDay === today) {
                nextUserCurrent = prevUserStreak.current > 0 ? prevUserStreak.current : 1;
            } else if (prevUserStreak.lastPlacedDay === yesterday) {
                nextUserCurrent = (prevUserStreak.current || 0) + 1;
            } else {
                nextUserCurrent = 1;
            }
            const nextUserBest = Math.max(prevUserStreak.best || 0, nextUserCurrent, update.nextStreak.best || 0);
            const effectiveStreakDays = Math.max(nextUserCurrent, update.nextStreak.current || 0);

            const targetAmount = Number(updatedGoal.targetAmount || 0);
            const progressPct = targetAmount > 0 ? Math.min(100, (update.newSaved / targetAmount) * 100) : 0;

            newlyUnlocked = evaluateAutoUnlocks({
                currentUnlocked: userDoc.unlockedThemes || ['classic'],
                streakDays: effectiveStreakDays,
                progressPct,
                goalCompleted: update.status === 'completed'
            });

            const userUpdateOps = {
                $set: {
                    streak: {
                        current: nextUserCurrent,
                        best: nextUserBest,
                        lastPlacedDay: today
                    }
                },
                $inc: {
                    points: totalPointsAwarded,
                    totalSavedMoney: Math.round(Number(claimed.amount) * 100) / 100,
                    ...(justCompleted ? { completedGoalsCount: 1 } : {})
                }
            };
            if (newlyUnlocked.length > 0) {
                userUpdateOps.$addToSet = { unlockedThemes: { $each: newlyUnlocked } };
            }

            const updatedUser = await User.findByIdAndUpdate(req.user.id, userUpdateOps, { returnDocument: 'after' });
            userPoints = updatedUser?.points || 0;
        }

        const countsMap = await getDepositCountsForGoals([updatedGoal._id], req.user.id);

        res.json({
            goal: enrichGoal(updatedGoal, countsMap.get(String(updatedGoal._id))),
            deposit: updatedDeposit,
            pointsAwarded: totalPointsAwarded,
            milestoneHit: update.milestoneHit,
            newlyUnlocked,
            userPoints
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.getThemes = async (req, res) => {
    try {
        let userDoc = await User.findById(req.user.id);
        if (!userDoc) return res.status(404).json({ message: 'User not found' });

        // Sync existing goal progress/points into user record on first load if user hasn't been backfilled yet
        const goals = await Goal.find({ userId: req.user.id });
        const maxGoalStreak = goals.reduce((m, g) => Math.max(m, g.streak?.current || 0, g.streak?.best || 0), 0);
        const maxGoalProgress = goals.reduce((m, g) => {
            const pct = g.targetAmount > 0 ? Math.min(100, ((g.savedAmount || 0) / g.targetAmount) * 100) : 0;
            return Math.max(m, pct);
        }, 0);
        const anyGoalCompleted = goals.some((g) => g.status === 'completed' || (g.targetAmount > 0 && (g.savedAmount || 0) >= g.targetAmount));
        const totalGoalPoints = goals.reduce((sum, g) => sum + (g.points || 0), 0);

        const effectiveStreak = Math.max(userDoc.streak?.current || 0, userDoc.streak?.best || 0, maxGoalStreak);
        const autoUnlocked = evaluateAutoUnlocks({
            currentUnlocked: userDoc.unlockedThemes || ['classic'],
            streakDays: effectiveStreak,
            progressPct: maxGoalProgress,
            goalCompleted: anyGoalCompleted
        });

        const needsPointsBackfill = (userDoc.points || 0) === 0 && totalGoalPoints > 0;
        if (autoUnlocked.length > 0 || needsPointsBackfill) {
            const ops = {};
            if (autoUnlocked.length > 0) {
                ops.$addToSet = { unlockedThemes: { $each: autoUnlocked } };
            }
            if (needsPointsBackfill) {
                ops.$set = { points: totalGoalPoints };
            }
            userDoc = await User.findByIdAndUpdate(req.user.id, ops, { returnDocument: 'after' });
        }

        res.json(
            buildThemesCatalogResponse({
                userUnlocked: userDoc.unlockedThemes || ['classic'],
                userPoints: userDoc.points || 0,
                userStreak: effectiveStreak
            })
        );
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.unlockTheme = async (req, res) => {
    try {
        const themeId = String(req.params.id || '').trim();
        const userDoc = await User.findById(req.user.id);
        if (!userDoc) return res.status(404).json({ message: 'User not found' });

        const check = evaluatePointsUnlock({
            themeId,
            currentUnlocked: userDoc.unlockedThemes || ['classic'],
            userPoints: userDoc.points || 0
        });

        if (!check.ok) {
            return res.status(check.status).json({ message: check.message });
        }

        if (check.alreadyUnlocked) {
            return res.json({
                unlocked: true,
                alreadyUnlocked: true,
                themeId,
                ...buildThemesCatalogResponse({
                    userUnlocked: userDoc.unlockedThemes || ['classic'],
                    userPoints: userDoc.points || 0,
                    userStreak: Math.max(userDoc.streak?.current || 0, userDoc.streak?.best || 0)
                })
            });
        }

        // Atomic spend: only deduct points and add theme if points >= cost and theme not yet unlocked
        const updatedUser = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                points: { $gte: check.cost },
                unlockedThemes: { $ne: themeId }
            },
            {
                $inc: { points: -check.cost },
                $addToSet: { unlockedThemes: themeId }
            },
            { returnDocument: 'after' }
        );

        if (!updatedUser) {
            // Re-check in case of concurrent idempotent unlock vs insufficient points
            const latest = await User.findById(req.user.id);
            if (latest && Array.isArray(latest.unlockedThemes) && latest.unlockedThemes.includes(themeId)) {
                return res.json({
                    unlocked: true,
                    alreadyUnlocked: true,
                    themeId,
                    ...buildThemesCatalogResponse({
                        userUnlocked: latest.unlockedThemes,
                        userPoints: latest.points || 0,
                        userStreak: Math.max(latest.streak?.current || 0, latest.streak?.best || 0)
                    })
                });
            }
            return res.status(400).json({ message: 'Not enough points to unlock this theme' });
        }

        res.json({
            unlocked: true,
            alreadyUnlocked: false,
            themeId,
            ...buildThemesCatalogResponse({
                userUnlocked: updatedUser.unlockedThemes,
                userPoints: updatedUser.points || 0,
                userStreak: Math.max(updatedUser.streak?.current || 0, updatedUser.streak?.best || 0)
            })
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

exports.updateGoalTheme = async (req, res) => {
    try {
        const filter = buildGoalFilter(req.params.id, req.user.id);
        if (!filter) return res.status(404).json({ message: 'Goal not found' });

        const themeId = String(req.body?.themeId || '').trim();
        const userDoc = await User.findById(req.user.id);
        if (!userDoc) return res.status(404).json({ message: 'User not found' });

        const check = validateGoalThemeSelection({
            themeId,
            currentUnlocked: userDoc.unlockedThemes || ['classic']
        });

        if (!check.ok) {
            return res.status(check.status).json({ message: check.message });
        }

        const updatedGoal = await Goal.findOneAndUpdate(
            filter,
            { $set: { themeId } },
            { returnDocument: 'after' }
        );
        if (!updatedGoal) return res.status(404).json({ message: 'Goal not found' });

        const countsMap = await getDepositCountsForGoals([updatedGoal._id], req.user.id);
        res.json(enrichGoal(updatedGoal, countsMap.get(String(updatedGoal._id))));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};
