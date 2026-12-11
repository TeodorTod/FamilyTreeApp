import { SUBSCRIPTION_PLAN } from '../enums/subscription-plan.enum';
import { hasActiveSubscription } from './subscription';

describe('hasActiveSubscription', () => {
  afterEach(() => jest.useRealTimers());

  it('accepts a configured plan without an expiration date', () => {
    expect(hasActiveSubscription({
      subscriptionPlan: SUBSCRIPTION_PLAN.ONE_YEAR,
      subscriptionEndAt: null,
    })).toBe(true);
  });

  it('does not grant access when a plan is missing even with a future end date', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-10T08:00:00Z'));

    expect(hasActiveSubscription({
      subscriptionPlan: null,
      subscriptionEndAt: new Date('2027-01-01T00:00:00Z'),
    })).toBe(false);
  });

  it('treats a subscription ending now as expired', () => {
    const now = new Date('2026-12-09T08:00:00Z');
    jest.useFakeTimers().setSystemTime(now);

    expect(hasActiveSubscription({
      subscriptionPlan: SUBSCRIPTION_PLAN.ONE_YEAR,
      subscriptionEndAt: now,
    })).toBe(false);
    expect(hasActiveSubscription({
      subscriptionPlan: SUBSCRIPTION_PLAN.ONE_YEAR,
      subscriptionEndAt: new Date(now.getTime() + 1),
    })).toBe(true);
  });
});
