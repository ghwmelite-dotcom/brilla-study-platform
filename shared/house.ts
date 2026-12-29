const standard = ['Blue','Red','Green','Yellow'];
export function houseId(value?: string | null) {
  if (!value || typeof value !== 'string') return null;
  const colour = standard.find(c => value.trim().toLowerCase() === c.toLowerCase()+' house');
  return colour ? 'house_'+colour.toLowerCase() : value;
}
export function houseLabel(value?: string | null) {
  const colour = standard.find(c => value === 'house_'+c.toLowerCase());
  return colour ? colour+' House' : value || '';
}
