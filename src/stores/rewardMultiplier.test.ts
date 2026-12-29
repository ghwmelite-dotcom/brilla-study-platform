// @vitest-environment jsdom
import { expect,it } from 'vitest';
import {activeMultiplier} from './rewardStore';
import {houseId, houseLabel} from '../../shared/house';

it('keeps the full active multiplier and hides stale or malformed responses',()=>{
  const data={multiplier:2,expiresAt:new Date(Date.now()+60000).toISOString(),used:false,appliesTo:'all'};
  expect(activeMultiplier(data)).toMatchObject({multiplier:2,expiresAt:data.expiresAt});
  for(const value of [2,null,{...data,used:true},{...data,expiresAt:'invalid'},{...data,expiresAt:'2000-01-01'}])expect(activeMultiplier(value)).toBeNull();
});
it('round trips standard houses and preserves custom ids',()=>{
  for(const value of ['Blue House','Yellow House','Red House','Green House','custom'])expect(houseLabel(houseId(value))).toBe(value);
});
