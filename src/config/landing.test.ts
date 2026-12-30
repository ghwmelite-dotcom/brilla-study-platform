import { describe, expect, it } from 'vitest';
import { AFFILIATE_CONFIG, commissionRange, estimateCommission, tierAfter } from './landing';

describe('Affiliate tier display and first-payment estimates', () => {
  it('covers every boundary and caps both top rates at 50%', () => {
    expect(commissionRange).toBe('25%–50%');
    expect(AFFILIATE_CONFIG.tiers.map(t => t.rate)).toEqual([25,30,40,50,50]);
    expect([0,5,6,15,16,30,31,50,51,100].map(n => tierAfter(n).rank)).toEqual([
      'Scout','Scout','Champion','Champion','Ambassador','Ambassador',
      'Legend','Legend','Brilla Elite','Brilla Elite',
    ]);
  });

  it('pays at the tier held before each qualifying payment, preserving pesewas', () => {
    expect(estimateCommission(1,50).total).toBe(12.5);
    expect(estimateCommission(6,50)).toMatchObject({ total:75, next:15 });
    expect(estimateCommission(10,50).total).toBe(135);
    expect(estimateCommission(16,50)).toMatchObject({ total:225, next:20 });
    expect(estimateCommission(31,50)).toMatchObject({ total:525, next:25 });
    expect(estimateCommission(51,50)).toMatchObject({ total:1025, next:25 });
    expect(estimateCommission(1,49.99).total).toBe(12.5);
  });

  it('accelerates teacher progression without multiplying the actual payout rate', () => {
    expect(tierAfter(3,true).rate).toBe(25);
    expect(estimateCommission(4,50,true)).toMatchObject({ total:50, next:15 });
    expect(estimateCommission(5,50,true).total).toBe(65);
    expect(tierAfter(10,true).rate).toBe(30);
    expect(tierAfter(11,true).rate).toBe(40);
  });
});
