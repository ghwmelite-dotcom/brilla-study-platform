import {expect,it} from 'vitest';
import {partnerDestination, partnerLogin} from './partnerNavigation';

it.each(['studio=weekly', 'tab=earnings', 'tab=campaigns'])('retains %s through partner sign-in', query => {
  const login = partnerLogin('?' + query + '&token=ignored&return=https://example.org');
  expect(login).toBe('/?login=true&affiliate=true&' + query);
  expect(partnerDestination(new URL(login, 'https://brillaprep.org').search)).toBe('/affiliate?' + query);
});
it('keeps invitations separate from external redirect parameters', () => {
  expect(partnerDestination('?affiliate=official')).toBe('/affiliate?tab=campaigns');
  expect(partnerDestination('?tab=other&redirect=https://example.org')).toBe('/affiliate');
});
