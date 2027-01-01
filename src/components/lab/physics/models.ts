// Idealised classroom models. Controls use the units printed on the instruments.
export type Dial = [label: string, unit: string, min: number, max: number, step: number, initial: number];
type Experiment = {
  name: string;
  controls: Dial[];
  axes: [string, string];
  formula: string;
  steps: string[];
  hint: string;
  interpret: (slope: number, intercept: number) => string;
};

export const gravity = 9.81;
export const rad = Math.PI / 180;
export const period = (cm: number) => 2 * Math.PI * Math.sqrt(cm / 100 / gravity);
export const refracted = (angle: number, index: number) => Math.asin(Math.sin(angle * rad) / index) / rad;
export const imageDistance = (object: number) => 10 * object / (object - 10);
export const wireResistance = (cm: number, area: number) => 1.1 * cm / 100 / area;
export const torque = (grams: number, cm: number) => grams * cm * gravity / 100000;
export const extension = (grams: number, k: number) => grams * gravity / 1000 / k;

export const labs = {
  'simple-pendulum': {
    name: 'Pendulum', axes: ['L (m)', 'T² (s²)'], formula: 'T = 2π√(L/g)',
    controls: [['Length', 'cm', 20, 100, 5, 100], ['Release angle', '°', 2, 10, 1, 9]],
    hint: 'The timer stops after 20 complete swings. At small angles, string length controls the period. This model ignores air resistance.',
    steps: [
      'Locate the fixed pivot above the brass bob. Predict what a shorter string will do to the swing time.',
      'Drag the bob sideways to choose a small release angle.',
      'Set the length to 100 cm, measured from the pivot to the centre of the bob.',
      'Release the bob. Watch it speed up as it passes through the lowest point.',
      'Let the timer count 20 complete swings. Use 4× to speed up the simulation clock.',
      'Record the reading. Run another trial at the same length and compare times.',
      'Divide the time for 20 swings by 20. Check your answer against the displayed period.',
      'Shorten the string by 10 cm each time. Record five lengths and estimate g from the T² against L graph.',
    ],
    interpret: m => 'g = 4π² / slope ≈ ' + (4 * Math.PI ** 2 / m).toFixed(2) + ' m/s²',
  },
  'ohms-law': {
    name: 'Ohm’s law', axes: ['I (A)', 'V (V)'], formula: 'V = IR',
    controls: [['Supply', 'V', 1, 12, 0.5, 6], ['Resistance', 'Ω', 5, 50, 5, 15]],
    hint: 'The ammeter sits in series. The voltmeter bridges the resistor. The moving dots show conventional current, with speed scaled for visibility.',
    steps: [
      'Trace the circuit from the positive terminal through the switch, ammeter and resistor.',
      'Find the two connections across the resistor. Why is the voltmeter connected in parallel?',
      'Close the switch and record the voltage and current.',
      'Keep the resistance fixed. Try five different supply voltages and record each pair.',
      'Inspect the graph of voltage against current. What happens when you double the voltage?',
      'Divide the change in voltage by the change in current. Compare the slope with the resistor setting.',
    ],
    interpret: m => 'R = slope ≈ ' + m.toFixed(2) + ' Ω',
  },
  'hookes-law': {
    name: 'Spring balance', axes: ['Force (N)', 'Extension (m)'], formula: 'F = ke',
    controls: [['Load', 'g', 0, 300, 50, 0], ['Spring constant', 'N/m', 20, 50, 5, 25]],
    hint: 'Read the pointer after the spring settles. Extension is the change from the unloaded length. The spring stays within its elastic range.',
    steps: [
      'Find the clamp at the top of the spring and the pointer at the bottom.',
      'Set the load to zero. Record the starting extension.',
      'Add 50 g. Watch the spring settle, then record the extension.',
      'Increase the load in 50 g steps. Collect at least six readings with the same spring.',
      'Study the extension against force graph. Predict the effect of doubling the load.',
      'Calculate the reciprocal of the slope to find the spring constant in N/m.',
    ],
    interpret: m => 'k = 1 / slope ≈ ' + (1 / m).toFixed(2) + ' N/m',
  },
  'refraction-snells-law': {
    name: 'Refraction', axes: ['sin r', 'sin i'], formula: 'n = sin i / sin r',
    controls: [['Incidence', '°', 5, 75, 1, 20], ['Refractive index', '', 1.3, 1.8, 0.01, 1.5]],
    hint: 'Measure both angles from the dashed normal. Light travels from air (n ≈ 1) into a transparent block and back into air.',
    steps: [
      'Locate both parallel faces of the transparent block.',
      'Find the dashed normal perpendicular to the entry face.',
      'Drag the ray source until the angle of incidence is 20°.',
      'Trace the incident ray from the source to the entry point.',
      'Follow the outgoing ray. Compare its direction with the incoming beam.',
      'Change the incidence slowly. Watch the ray bend at both faces.',
      'Read the angle inside the block and record the pair.',
      'Keep the material fixed. Repeat at 30°, 40°, 50°, 60° and 70°.',
      'Compare sin i and sin r on the graph. Is their ratio constant?',
      'Use the gradient to estimate the refractive index of the block.',
    ],
    interpret: m => 'n = slope ≈ ' + m.toFixed(3),
  },
  'lens-formula': {
    name: 'Convex lens', axes: ['1/u (cm⁻¹)', '1/v (cm⁻¹)'], formula: '1/f = 1/u + 1/v',
    controls: [['Object distance', 'cm', 15, 45, 1, 20], ['Screen distance', 'cm', 10, 35, 0.1, 28]],
    hint: 'The rays meet at the image. Move the screen to the intersection until the inverted arrow is sharp. The thin lens has two focal points marked F.',
    steps: [
      'Find the illuminated arrow on the left. Set its distance to 20 cm.',
      'Trace the horizontal ray through the lens and through the far focal point.',
      'Drag the screen along the rail. Observe the inverted image.',
      'Bring the image into focus, then record the screen distance.',
      'Try at least five object distances. Refocus the screen after each change.',
      'Calculate the reciprocals of the object and image distances.',
      'Examine the graph of 1/v against 1/u. What sign does the slope have?',
      'Take the reciprocal of the vertical intercept to estimate the focal length.',
    ],
    interpret: (_, b) => b > 0 ? 'f = 1 / intercept ≈ ' + (1 / b).toFixed(2) + ' cm' : 'Try more widely spaced objects.',
  },
  'principle-of-moments': {
    name: 'Moments', axes: ['Left (N·m)', 'Right (N·m)'], formula: 'Moment = force × arm',
    controls: [['Left mass', 'g', 50, 200, 25, 100], ['Left arm', 'cm', 5, 50, 1, 30],
      ['Right mass', 'g', 50, 200, 25, 75], ['Right arm', 'cm', 5, 50, 1, 20]],
    hint: 'Arms are distances from the central pivot. The tilt shows which side wins. At balance, clockwise and anticlockwise moments are equal.',
    steps: [
      'Identify the pivot at the 50 cm mark. Both arms are measured from this point.',
      'Set a 100 g mass 30 cm to the left of the pivot.',
      'Try 50 g on the right. The required 60 cm arm exceeds the rule. Try 75 g instead.',
      'Slide the right mass until the rule balances. Record both moments.',
      'Try 150 g at 20 cm on the left and 100 g on the right. Find the balance point.',
      'Choose another left mass and predict the right mass for equal arms.',
      'Test your prediction and record the balanced moments.',
    ],
    interpret: m => 'Balanced moments give a slope of 1. Yours is ' + m.toFixed(2) + '.',
  },
  'resistance-wire-length': {
    name: 'Resistance wire', axes: ['Length (m)', 'R (Ω)'], formula: 'R = ρL / A',
    controls: [['Wire length', 'cm', 20, 100, 1, 20], ['Area', 'mm²', 0.1, 0.5, 0.05, 0.2]],
    hint: 'The brass slider selects the active length of nichrome wire. This model holds its temperature constant and uses a 1 V supply.',
    steps: [
      'Trace the series circuit. The slider connects the chosen length of wire.',
      'Find the voltmeter across the active part of the wire.',
      'Move the slider to 20 cm. Close the switch and read both meters.',
      'Calculate V/I and compare with the displayed resistance. Record the reading.',
      'Keep area fixed and add 10 cm each time until you reach 80 cm.',
      'Examine the resistance against length graph. What happens when length doubles?',
      'Calculate the gradient in ohms per metre.',
      'Multiply the slope by the area in square metres to estimate resistivity.',
    ],
    interpret: m => 'ρ / A = slope ≈ ' + m.toFixed(2) + ' Ω/m',
  },
} satisfies Record<string, Experiment>;

export type Lab = keyof typeof labs;
export function isLab(slug: string): slug is Lab {
  return Object.prototype.hasOwnProperty.call(labs, slug);
}
export const defaults = (lab: Lab) => labs[lab].controls.map(d => d[5]);
export const circuit = (lab: Lab) => lab === 'ohms-law' || lab === 'resistance-wire-length';

export function reading(lab: Lab, [a, b, c, d]: number[], closed: boolean) {
  const voltage = closed ? (lab === 'ohms-law' ? a : 1) : 0;
  switch (lab) {
    case 'simple-pendulum': return [a / 100, period(a) ** 2];
    case 'ohms-law': return [voltage / b, voltage];
    case 'hookes-law': return [a * gravity / 1000, extension(a,b)];
    case 'refraction-snells-law': return [Math.sin(refracted(a,b) * rad), Math.sin(a * rad)];
    case 'lens-formula': return [1 / a, 1 / b];
    case 'principle-of-moments': return [torque(a,b), torque(c,d)];
    case 'resistance-wire-length': return [a / 100, wireResistance(a,b)];
  }
}

export function fit(points: {x: number; y: number}[]) {
  const n = points.length;
  if (n < 2) return null;
  const x = points.reduce((s,p) => s + p.x, 0) / n;
  const y = points.reduce((s,p) => s + p.y, 0) / n;
  const variance = points.reduce((s,p) => s + (p.x - x) ** 2, 0);
  if (variance < 1e-12) return null;
  const m = points.reduce((s,p) => s + (p.x - x) * (p.y - y), 0) / variance;
  return {m, b: y - m * x};
}
