import { describe, expect, it } from 'vitest';
import { calculateTrackedUserOverage, PLANS } from './plans';

describe('graduated tracked-user overage', () => {
  it.each([
    [130, 0, 0], [131, 360, 360], [1500, 49320, 49320],
    [1501, 49630, 49570], [2000, 64820, 61820],
    [2500, 77320, 71820], [2501, 77420, 71900],
    [5000, 102320, 91820],
  ])('%i users', (users, monthly, yearly) => {
    expect(calculateTrackedUserOverage(users, 'monthly').totalCents).toBe(monthly);
    expect(calculateTrackedUserOverage(users, 'yearly').totalCents).toBe(yearly);
  });

  it('displays the approved base prices', () => {
    expect([PLANS.starter.monthlyPrice, PLANS.starter.yearlyTotal]).toEqual([25, 228]);
    expect([PLANS.pro.monthlyPrice, PLANS.pro.yearlyTotal]).toEqual([59, 588]);
  });
});
