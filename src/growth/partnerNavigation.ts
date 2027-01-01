// Carry only known workspaces through sign-in. Never accept a return URL or pass through credentials.
export function partnerDestination(search: string) {
  const params = new URLSearchParams(search);
  if (params.get('studio') === 'weekly') return '/affiliate?studio=weekly';
  if (params.get('tab') === 'earnings') return '/affiliate?tab=earnings';
  if (params.get('tab') === 'campaigns' || params.get('affiliate') === 'official') return '/affiliate?tab=campaigns';
  return '/affiliate';
}

export function partnerLogin(search: string) {
  const query = partnerDestination(search).split('?')[1];
  return '/?login=true&affiliate=true' + (query ? '&' + query : '');
}
