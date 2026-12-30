import { describe, expect, it } from 'vitest';
import { AFFILIATE_CONFIG, commissionRange, estimateCommission, tierAfter } from './landing';

describe('Affiliate tier display and first-payment estimates', () => {
  it('covers every boundary and gives each promotion five more percentage points', () => {
    expect(commissionRange).toBe('20%–40%');
    expect(AFFILIATE_CONFIG.tiers.map(t => t.rate)).toEqual([20,25,30,35,40]);
    expect([0,5,6,15,16,30,31,50,51,100].map(n => tierAfter(n).rank)).toEqual([
      'Scout','Scout','Champion','Champion','Ambassador','Ambassador',
      'Legend','Legend','Brilla Elite','Brilla Elite',
    ]);
  });

  it('pays at the tier held before each qualifying payment, preserving pesewas', () => {
    expect(estimateCommission(1,50).total).toBe(10);
    expect(estimateCommission(6,50)).toMatchObject({ total:60, next:12.5 });
    expect(estimateCommission(10,50).total).toBe(110);
    expect(estimateCommission(16,50)).toMatchObject({ total:185, next:15 });
    expect(estimateCommission(31,50)).toMatchObject({ total:410, next:17.5 });
    expect(estimateCommission(51,50)).toMatchObject({ total:760, next:20 });
    expect(estimateCommission(1,49.97).total).toBe(9.99);
  });

  it('accelerates teacher progression without multiplying the actual payout rate', () => {
    expect(tierAfter(3,true).rate).toBe(20);
    expect(estimateCommission(4,50,true)).toMatchObject({ total:40, next:12.5 });
    expect(estimateCommission(5,50,true).total).toBe(52.5);
    expect(tierAfter(10,true).rate).toBe(25);
    expect(tierAfter(11,true).rate).toBe(30);
  });
});
