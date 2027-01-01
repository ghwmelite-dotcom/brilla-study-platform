import { describe, expect, it } from 'vitest';
import { getExperimentBySlug } from '@/data/experiments';
import { defaults, fit, imageDistance, labs, period, reading, refracted, type Lab } from './models';

describe('Physics bench', () => {
  for (const slug of Object.keys(labs) as Lab[]) {
    it(slug+' matches the practice session and gives finite instrument readings', () => {
      const experiment = getExperimentBySlug(slug)!;
      expect(experiment.simulationType).toBe('phet');
      expect(experiment.procedure.length).toEqual(labs[slug].steps.length);
      for (const values of [defaults(slug),labs[slug].controls.map(c=>c[2]),labs[slug].controls.map(c=>c[3])]) {
        expect(reading(slug,values,true).every(Number.isFinite)).toBe(true);
      }
    });
  }
  it('recovers g from the T² vs L slope',()=>{
    expect(period(100)).toBeCloseTo(2.006,3);
    const points = [20,40,60,80,100].map(l=>({x:l/100,y:period(l)**2}));
    expect(4*Math.PI**2/fit(points)!.m).toBeCloseTo(9.81);
    expect(fit([points[0],points[0]])).toBeNull();
  });
  it('uses SI units for springs, torque and nichrome',()=>{
    expect(reading('hookes-law',[100,25],true)[1]).toBeCloseTo(.03924,5);
    const [left,right] = reading('principle-of-moments',[100,30,75,40],true);
    expect(left).toBeCloseTo(.2943,4);
    expect(right).toBeCloseTo(left);
    expect(reading('resistance-wire-length',[20,.2],true)[1]).toBeCloseTo(1.1);
  });
  it('opens the circuit and obeys Ohm’s law',()=>{
    expect(reading('ohms-law',[6,15],false)).toEqual([0,0]);
    expect(reading('ohms-law',[6,15],true)).toEqual([.4,6]);
  });
  it('models Snell’s law and a 10 cm converging lens',()=>{
    expect(refracted(30,1.5)).toBeCloseTo(19.47);
    expect(imageDistance(20)).toBe(20);
    expect(imageDistance(15)).toBe(30);
    expect(fit([15,20,30].map(u=>({x:1/u,y:1/imageDistance(u)})))!.b).toBeCloseTo(.1);
  });
});
