const test = require('node:test');
const assert = require('node:assert/strict');
const {
    getPhnomPenhDateString,
    getPreviousDayString,
    computeGoalMetrics,
    computePlacementUpdate
} = require('../utils/goalLogic');

test('getPhnomPenhDateString formats UTC timestamp in Asia/Phnom_Penh (+07:00)', () => {
    // 2026-05-10 18:00:00 UTC is 2026-05-11 01:00:00 in Asia/Phnom_Penh
    const utcEvening = new Date('2026-05-10T18:00:00.000Z');
    assert.equal(getPhnomPenhDateString(utcEvening), '2026-05-11');

    // 2026-05-10 16:59:59 UTC is 2026-05-10 23:59:59 in Asia/Phnom_Penh
    const utcBeforeMidnightPP = new Date('2026-05-10T16:59:59.000Z');
    assert.equal(getPhnomPenhDateString(utcBeforeMidnightPP), '2026-05-10');
});

test('getPreviousDayString handles month and year rollovers', () => {
    assert.equal(getPreviousDayString('2026-03-01'), '2026-02-28');
    assert.equal(getPreviousDayString('2024-03-01'), '2024-02-29'); // leap year
    assert.equal(getPreviousDayString('2026-01-01'), '2025-12-31');
});

test('computeGoalMetrics computes daysLeft, perDay, perWeek, and caps displaySaved', () => {
    // Today in Phnom Penh: 2026-05-10 (03:00 UTC = 10:00 Phnom Penh)
    const now = new Date('2026-05-10T03:00:00.000Z');
    const goal = {
        targetAmount: 100,
        savedAmount: 30,
        targetDate: '2026-05-20'
    };
    const m = computeGoalMetrics(goal, now);
    assert.equal(m.savedAmount, 30);
    assert.equal(m.displaySaved, 30);
    assert.equal(m.progressPct, 30);
    assert.equal(m.remaining, 70);
    assert.equal(m.daysLeft, 10);
    assert.equal(m.perDay, 7);
    assert.equal(m.perWeek, 49);

    // Past targetDate clamps daysLeft to 1
    const pastGoal = { targetAmount: 100, savedAmount: 20, targetDate: '2026-05-01' };
    const pastMetrics = computeGoalMetrics(pastGoal, now);
    assert.equal(pastMetrics.daysLeft, 1);
    assert.equal(pastMetrics.perDay, 80);

    // Oversaved goal keeps real savedAmount but caps displaySaved and progressPct
    const overGoal = { targetAmount: 100, savedAmount: 125, targetDate: '2026-05-20' };
    const overMetrics = computeGoalMetrics(overGoal, now);
    assert.equal(overMetrics.savedAmount, 125);
    assert.equal(overMetrics.displaySaved, 100);
    assert.equal(overMetrics.progressPct, 100);
    assert.equal(overMetrics.remaining, 0);
});

test('computePlacementUpdate handles streak increment, same-day no-op, and reset', () => {
    const now = new Date('2026-05-10T05:00:00.000Z'); // 2026-05-10 in Phnom Penh

    // First ever placement -> streak = 1, points = round(10*10) + min(50, 5*1) = 105
    const first = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 0, streak: { current: 0, best: 0, lastPlacedDay: null }, milestonesReached: [] },
        10,
        now
    );
    assert.deepEqual(first.nextStreak, { current: 1, best: 1, lastPlacedDay: '2026-05-10' });
    assert.equal(first.pointsAwarded, 105);

    // Same day placement -> streak stays 1
    const sameDay = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 10, streak: { current: 3, best: 5, lastPlacedDay: '2026-05-10' }, milestonesReached: [] },
        5,
        now
    );
    assert.deepEqual(sameDay.nextStreak, { current: 3, best: 5, lastPlacedDay: '2026-05-10' });
    assert.equal(sameDay.pointsAwarded, 50 + 15);

    // Yesterday placement -> streak increments, best updates
    const yesterday = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 10, streak: { current: 5, best: 5, lastPlacedDay: '2026-05-09' }, milestonesReached: [] },
        10,
        now
    );
    assert.deepEqual(yesterday.nextStreak, { current: 6, best: 6, lastPlacedDay: '2026-05-10' });
    assert.equal(yesterday.pointsAwarded, 100 + 30);

    // Streak bonus caps at 50 (e.g. streak 12 -> 5*12 = 60 -> capped at 50)
    const highStreak = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 10, streak: { current: 11, best: 11, lastPlacedDay: '2026-05-09' }, milestonesReached: [] },
        2,
        now
    );
    assert.equal(highStreak.nextStreak.current, 12);
    assert.equal(highStreak.pointsAwarded, 20 + 50);

    // Missed a day -> resets to 1, keeps best
    const missed = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 10, streak: { current: 7, best: 9, lastPlacedDay: '2026-05-07' }, milestonesReached: [] },
        5,
        now
    );
    assert.deepEqual(missed.nextStreak, { current: 1, best: 9, lastPlacedDay: '2026-05-10' });
});

test('computePlacementUpdate detects milestones and sets completed status at 100%', () => {
    const now = new Date('2026-05-10T05:00:00.000Z');

    const hit25 = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 20, milestonesReached: [], status: 'active' },
        5,
        now
    );
    assert.deepEqual(hit25.newlyCrossed, [25]);
    assert.equal(hit25.milestoneHit, 25);
    assert.equal(hit25.status, 'active');

    // Jumping across multiple milestones at once (e.g., 25% -> 80%)
    const jump = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 25, milestonesReached: [25], status: 'active' },
        55,
        now
    );
    assert.deepEqual(jump.newlyCrossed, [50, 75]);
    assert.equal(jump.milestoneHit, 75);
    assert.equal(jump.status, 'active');

    // Reaching 100% sets status to completed
    const complete = computePlacementUpdate(
        { targetAmount: 100, savedAmount: 80, milestonesReached: [25, 50, 75], status: 'active' },
        25,
        now
    );
    assert.deepEqual(complete.newlyCrossed, [100]);
    assert.equal(complete.milestoneHit, 100);
    assert.equal(complete.status, 'completed');
});

test('placeDeposit controller is idempotent when called twice for the same deposit', async () => {
    const Goal = require('../models/Goal');
    const Deposit = require('../models/Deposit');
    const GoalController = require('../controller/GoalController');

    const goalId = '64f000000000000000000001';
    const depositId = '64f000000000000000000002';
    const userId = '64f000000000000000000003';

    const state = {
        goal: {
            _id: goalId,
            userId,
            name: 'iPhone',
            targetAmount: 100,
            savedAmount: 0,
            currentAmount: 0,
            points: 0,
            streak: { current: 0, best: 0, lastPlacedDay: null },
            milestonesReached: [],
            status: 'active'
        },
        deposit: {
            _id: depositId,
            goalId,
            userId,
            amount: 25,
            placed: false,
            placedAt: null,
            pointsAwarded: 0
        }
    };

    const origGoalFindOne = Goal.findOne;
    const origGoalFindOneAndUpdate = Goal.findOneAndUpdate;
    const origDepositFindOneAndUpdate = Deposit.findOneAndUpdate;
    const origDepositFindOne = Deposit.findOne;
    const origDepositAggregate = Deposit.aggregate;

    Goal.findOne = async () => ({ ...state.goal });
    Goal.findOneAndUpdate = async (_filter, ops) => {
        if (ops.$set) Object.assign(state.goal, ops.$set);
        if (ops.$inc?.points) state.goal.points += ops.$inc.points;
        if (ops.$addToSet?.milestonesReached?.$each) {
            state.goal.milestonesReached.push(...ops.$addToSet.milestonesReached.$each);
        }
        return { ...state.goal };
    };
    Deposit.findOneAndUpdate = async (filter, ops) => {
        if (filter.placed === false) {
            if (state.deposit.placed) return null;
            const before = { ...state.deposit };
            Object.assign(state.deposit, ops.$set);
            return before;
        }
        Object.assign(state.deposit, ops.$set);
        return { ...state.deposit };
    };
    Deposit.findOne = async () => ({ ...state.deposit });
    Deposit.aggregate = async () => [{ _id: { goalId, placed: state.deposit.placed }, count: 1 }];

    try {
        const makeRes = () => {
            const out = { statusCode: 200, body: null };
            return {
                status(code) { out.statusCode = code; return this; },
                json(data) { out.body = data; return out; },
                out
            };
        };

        const req = { params: { id: goalId, depositId }, user: { id: userId } };

        const res1 = makeRes();
        await GoalController.placeDeposit(req, res1);
        assert.equal(res1.out.statusCode, 200);
        assert.equal(res1.out.body.goal.savedAmount, 25);
        assert.equal(res1.out.body.pointsAwarded, 255);
        assert.equal(res1.out.body.milestoneHit, 25);

        // Second call (duplicate) must not double-count
        const res2 = makeRes();
        await GoalController.placeDeposit(req, res2);
        assert.equal(res2.out.statusCode, 200);
        assert.equal(res2.out.body.goal.savedAmount, 25);
        assert.equal(res2.out.body.pointsAwarded, 255);
        assert.equal(res2.out.body.milestoneHit, null);
    } finally {
        Goal.findOne = origGoalFindOne;
        Goal.findOneAndUpdate = origGoalFindOneAndUpdate;
        Deposit.findOneAndUpdate = origDepositFindOneAndUpdate;
        Deposit.findOne = origDepositFindOne;
        Deposit.aggregate = origDepositAggregate;
    }
});
