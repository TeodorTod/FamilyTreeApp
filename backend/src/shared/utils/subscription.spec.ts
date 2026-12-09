import { SUBSCRIPTION_PLAN } from '../enums/subscription-plan.enum';
import { hasActiveSubscription } from './subscription';

describe('hasActiveSubscription', () => {
  afterEach(() => jest.useRealTimers());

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
