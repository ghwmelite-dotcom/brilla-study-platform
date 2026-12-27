import {describe,it,expect} from 'vitest';
import {matchesWrittenAnswer as matches} from '../written-answer';

describe('written practice marking',()=>{
  it.each([
    ['1/8 or 0.125','0.125'],['1/8 or 0.125','2/16'],['1/8','0.125'],
    ['18 m/s²','18.0m/s^2'],['-2 kg','−4/2 kg'],['7.5%','7.50 %'],
    ['1/3','2/6'],['0.25',' .25 '],['0','0.00']
  ])('accepts %s as %s',(key,value)=>expect(matches('calculation',value,key)).toBe(true));
  it.each([
    ['1/3','0.3333333333333333'],['1/8','1/0'],['18 m/s²','18 m/s'],
    ['18 m/s²','18'],['7.5%','7.5'],['2 kg','-2 kg'],['2 m','2 M'],
    ['2 m','2 mm'],['1','1.00000000000000001'],['1','1 or 9'],
    ['1 or 2','1'],['0','0/0'],['2','1+1'],['0.59','59/100','Give to two decimal places.'],
    ['1/4','2/8','Convert 0.25 to a fraction in lowest terms'],
    ['2.88','2.880','Calculate pH to two decimals'],
    ['2','2/1','State the nearest integer'],
    ['1','1'.repeat(10000)]
  ])('rejects %s vs %s',(key,value,prompt)=>expect(matches('calculation',value,key,prompt)).toBe(false));
  it('preserves meaning and part order',()=>{
    expect(matches('structured','(a) Ga\n(b) Ewe','(a) Ga  (b) Ewe')).toBe(true);
    expect(matches('structured','(b) Ewe (a) Ga','(a) Ga (b) Ewe')).toBe(false);
    expect(matches('short_answer','A. wrong','A')).toBe(false);
    expect(matches('short_answer','not oxygen','oxygen')).toBe(false);
    expect(matches('direct_answer','e','ɛ')).toBe(false);
    expect(matches('direct_answer','e\u0301','é')).toBe(true);
    expect(matches('direct_answer','CO2','CO₂')).toBe(true);
    expect(matches('direct_answer','Co2','CO₂')).toBe(false);
    expect(matches('direct_answer','oxygen','O₂','What is the formula?')).toBe(false);
    expect(matches('direct_answer','O₂','Oxygen','', 'nsmq_bio_sr_003')).toBe(true);
    expect(matches('direct_answer','O₂','Oxygen','', 'unrelated')).toBe(false);
  });
});
