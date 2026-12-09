const test = require('node:test');
const assert = require('node:assert/strict');
const { periodMetaForDate } = require('../utils/payPeriod');

const PAY_DAYS = { payDay1: 10, payDay2: 25 };

test('early claim window opens 1-3 days before pay day and closes after early claim', () => {
    // Dec 9 (1 day before Dec 10 Period A)
    const dec9 = new Date(2026, 11, 9);
    const beforeClaim = periodMetaForDate('bimonthly', '2026-11-B', dec9, '2026-11-B', PAY_DAYS);
    assert.equal(beforeClaim.canClaim, false);
    assert.equal(beforeClaim.canEarlyClaim, true);
    assert.equal(beforeClaim.earlyClaimTarget.periodKey, '2026-11-A');
    assert.equal(beforeClaim.earlyClaimTarget.daysEarly, 1);
    assert.equal(beforeClaim.noticeType, 'period_ending');

    // Dec 5 (5 days before Dec 10) -> outside 3-day early window
    const dec5 = new Date(2026, 11, 5);
    const tooEarly = periodMetaForDate('bimonthly', '2026-11-B', dec5, '2026-11-B', PAY_DAYS);
    assert.equal(tooEarly.canEarlyClaim, false);
    assert.equal(tooEarly.earlyClaimTarget, null);

    // After claiming 2026-11-A early on Dec 9:
    const afterEarlyClaimDec9 = periodMetaForDate('bimonthly', '2026-11-A', dec9, '2026-11-A', PAY_DAYS, {
        earlyClaimedForPeriodKey: '2026-11-A',
        actualPayDate: '2026-12-09',
    });
    assert.equal(afterEarlyClaimDec9.isEarlyClaimedActive, true);
    assert.equal(afterEarlyClaimDec9.activePeriod.periodKey, '2026-11-A');
    assert.equal(afterEarlyClaimDec9.canClaim, false);
    assert.equal(afterEarlyClaimDec9.canEarlyClaim, false);
    assert.equal(afterEarlyClaimDec9.unclaimedCurrentPeriod, false);
    // Schedule preserved: next pay date is still Dec 25 (Period B)
    assert.equal(afterEarlyClaimDec9.nextPayPeriod.payDateLabel, 'Dec 25');

    // Next day (Dec 10): already claimed, does NOT ask again
    const dec10 = new Date(2026, 11, 10);
    const nextDay = periodMetaForDate('bimonthly', '2026-11-A', dec10, '2026-11-A', PAY_DAYS, {
        earlyClaimedForPeriodKey: '2026-11-A',
        actualPayDate: '2026-12-09',
    });
    assert.equal(nextDay.canClaim, false);
    assert.equal(nextDay.unclaimedCurrentPeriod, false);
    assert.equal(nextDay.noticeType, 'caught_up');
});

test('delayed salary keeps previous period active and allows claiming on later days', () => {
    // Dec 10 (pay day) -> canClaim + canMarkDelayed
    const dec10 = new Date(2026, 11, 10);
    const onPayDay = periodMetaForDate('bimonthly', '2026-11-B', dec10, '2026-11-B', PAY_DAYS);
    assert.equal(onPayDay.canClaim, true);
    assert.equal(onPayDay.canMarkDelayed, true);
    assert.equal(onPayDay.isDelayed, false);

    // User marks salary delayed -> noticeType = salary_delayed, still claimable on Dec 12
    const dec12 = new Date(2026, 11, 12);
    const onDec12 = periodMetaForDate('bimonthly', '2026-11-B', dec12, '2026-11-B', PAY_DAYS, {
        delayedPeriodKey: '2026-11-A',
    });
    assert.equal(onDec12.canClaim, true);
    assert.equal(onDec12.isDelayed, true);
    assert.equal(onDec12.canMarkDelayed, false);
    assert.equal(onDec12.noticeType, 'salary_delayed');
    assert.equal(onDec12.unclaimedCurrentPeriod, true);

    // After claiming on Dec 12 -> caught up, next payday still Dec 25
    const afterDelayedClaim = periodMetaForDate('bimonthly', '2026-11-A', dec12, '2026-11-A', PAY_DAYS, {
        actualPayDate: '2026-12-12',
    });
    assert.equal(afterDelayedClaim.canClaim, false);
    assert.equal(afterDelayedClaim.isDelayed, false);
    assert.equal(afterDelayedClaim.nextPayPeriod.payDateLabel, 'Dec 25');
});
