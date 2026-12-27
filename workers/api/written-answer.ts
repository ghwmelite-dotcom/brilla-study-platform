// Practice only. No expression evaluation, fuzzy similarity or partial credit.
const alternatives = new Map<string, readonly string[]>([
  ['nsmq_bio_sr_003', ['Oxygen', 'O2', 'O₂']],
  ['nsmq_bio_sr_040', ['Oxygen', 'O2', 'O₂']],
  ['nsmq_bio_sr_041', ['Carbon dioxide', 'CO2', 'CO₂']],
  ['nsmq_bio_sr_051', ['Carbon dioxide', 'CO2', 'CO₂']],
  ['nsmq_chem_sr_053', ['Carbon dioxide', 'CO2', 'CO₂']],
  ['nsmq_bio_sr_004', ['Artery', 'an artery', 'arteries']],
  ['nsmq_bio_sr_014', ['Femur', 'thigh bone', 'thighbone']],
  ['nsmq_bio_rid_004', ['The heart', 'heart']],
  ['nsmq_bio_sr_036', ['Heart', 'the heart']],
]);

function clean(text: string) {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ').replace(/−/g, '-');
}

function quantity(text: string) {
  if (text.length > 96) return null;
  const match = /^([+-]?)(\d+(?:\.\d+|\/\d+)?|\.\d+) *(%|°C|°|kg|mg|g|km|cm|mm|m|s|h|min|mol|V|A|W|kJ|J|N|Pa|Hz|m\/s|m\/s²|cm²|m²|cm³|m³|g\/cm³|kJ\/mol)?$/
    .exec(text.replaceAll('^2', '²').replaceAll('^3', '³'));
  if (!match) return null;
  const [number, divisor] = match[2].split('/');
  const places = number.split('.')[1]?.length ?? 0;
  const denominator = divisor ? BigInt(divisor) : 10n ** BigInt(places);
  if (!denominator) return null;
  const numerator = BigInt(number.replace('.', '')) * (match[1] === '-' ? -1n : 1n);
  return { numerator, denominator, unit: match[3] };
}

export function matchesWrittenAnswer(
  type: unknown, submitted: string, expected: string, prompt = '', id = '',
): boolean {
  const value = clean(submitted);
  const key = clean(expected);
  if (!key || !value) return false;
  if (value === key) return true;
  const aliases = alternatives.get(id);
  if (aliases?.[0] === key && aliases.slice(1).some(alias =>
    /\d|[₂]/.test(alias) ? value === alias : value.toLowerCase() === alias
  )) return true;

  // Subscripts may be entered with a plain keyboard. Element case matters.
  if (/^(?:[A-Z][a-z]?[0-9₀-₉]*)+$/.test(key) && /[0-9₀-₉]/.test(key)) {
    const plain = (text: string) => text.replace(/[₀-₉]/g, c => String(c.charCodeAt(0) - 0x2080));
    return plain(value) === plain(key);
  }
  if (['calculation','problem','direct_answer','short_answer'].includes(String(type))) {
    const parts = key.split(' or ');
    const target = quantity(parts[0]);
    if (target) {
      const requiresFormat = /\b(?:decimals?|significant (?:figures?|digits?)|simplest form|lowest terms|(?:as|to|in) (?:a )?fraction|standard form|nearest|dp|sf)\b/i;
      if (requiresFormat.test(prompt)) return false;
      const equal = (item: ReturnType<typeof quantity>) => item !== null &&
        target.unit === item.unit && target.numerator * item.denominator === item.numerator * target.denominator;
      // Only collapse alternatives when they describe the very same quantity.
      return parts.every(part => equal(quantity(part))) && equal(quantity(value));
    }
  }
  return value.toLowerCase() === key.toLowerCase();
}
