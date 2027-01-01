// Each scene is a single observation, with text equivalents in the exercise.
type SceneProps = { active: boolean }

function Glass() {
  return <linearGradient id="vl-glass">
    <stop stopColor="#75bbc8"/><stop offset=".12" stopColor="white"/>
    <stop offset=".35" stopColor="#c6f0f0"/><stop offset=".7" stopColor="#f4ffff"/>
    <stop offset=".9" stopColor="#9ddbe7"/><stop offset="1" stopColor="#66acbc"/>
  </linearGradient>
}

export function Titration({ active }: SceneProps) {
  return <>
    <defs>
      <Glass/>
      <linearGradient id="vl-liquid">
        <stop stopColor="#ac1236"/><stop offset=".45" stopColor="#ff6378"/><stop offset="1" stopColor="#e32049"/>
      </linearGradient>
      <linearGradient id="vl-orange">
        <stop stopColor="#d55006"/><stop offset=".45" stopColor="#ffb435"/><stop offset="1" stopColor="#f86d05"/>
      </linearGradient>
    </defs>
    <ellipse cx="193" cy="225" rx="128" ry="10" fill="#2d7168" opacity=".14"/>
    <path d="M104 214V14" stroke="#265366" strokeWidth="10"/>
    <path d="M102 210V14" stroke="#9fbaca" strokeWidth="3"/>
    <path d="M80 220h122l-6-11H88Z" fill="#376278" stroke="#143b4d" strokeWidth="2"/>
    <path d="M105 35H220" stroke="#30536b" strokeWidth="6"/>
    <rect x="93" y="25" width="22" height="20" rx="4" fill="#143449"/>
    <circle cx="104" cy="35" r="5" fill="#64dcc9"/>
    <path d="M211 3h18v57l-7 11v9h-4v-9l-7-11Z" fill="url(#vl-glass)" stroke="#24586a" strokeWidth="2"/>
    <path d="M214 11q6 3 12 0v46h-12Z" fill="#53d4ec" opacity=".6"/>
    {Array.from({length: 10}, (_, i) => <path key={i} d={`M229 ${6+i*5}h${i%2 ? -4 : -8}`} stroke="#193c50"/>)}
    <rect x="202" y="31" width="36" height="9" rx="3" fill="#356179"/>
    <path d="M209 61h31" stroke="#136e72" strokeWidth="7"/>
    <circle cx="220" cy="61" r="6" fill="#123947"/>
    <path d="M205 224h64l39-6-13-10H145l-10 10Z" fill="white" stroke="#98c9d0" strokeWidth="2"/>
    <path d="M201 100h38v39l41 65q6 14-15 16a417 417 0 0 1-90 0q-21-2-15-16l41-65Z" fill="url(#vl-glass)" fillOpacity=".88" stroke="#235569" strokeWidth="2.5"/>
    <rect x="196" y="96" rx="4" width="48" height="9" fill="url(#vl-glass)" stroke="#235569" strokeWidth="2"/>
    <path d="M186 171h68l22 36q3 7-12 9a405 405 0 0 1-88 0q-15-2-12-9Z" fill="url(#vl-liquid)"/>
    <path className="vl-changed" d="M186 171h68l22 36q3 7-12 9a405 405 0 0 1-88 0q-15-2-12-9Z" fill="url(#vl-orange)" opacity={active ? 1 : 0}/>
    <ellipse className="vl-changed" cx="220" cy="171" rx="34" ry="4" fill={active ? '#ffd875' : '#ffa2a7'}/>
    <path d="M208 111v30l-36 61" stroke="white" opacity=".8" strokeWidth="6"/>
    <path d="M238 150h-10m16 10h-10m16 10h-10m17 10h-10m17 10h-10" stroke="#214353" strokeWidth="1.5"/>
    <path className="vl-drop" d="M220 80q-10 13 0 14 10-1 0-14Z" fill="#05aaca" stroke="#117998"/>
    <path d="M247 35h29l13-13h20M185 181h-36l-19-19h-10" stroke="#276766" strokeWidth="1.6"/>
    <circle cx="247" cy="35" r="3" fill="#0b6263"/><circle cx="185" cy="181" r="3" fill="#0b6263"/>
    <text x="317" y="27">NaOH</text>
    <text x="22" y="152">Methyl<tspan x="22" dy="19">orange</tspan></text>
    <text x="302" y="201" className="vl-changed" fill={active ? '#93420d' : '#a21b46'}>{active ? 'Orange' : 'Red'}</text>
  </>
}

export function MicroscopeSlide({ active }: SceneProps) {
  return <>
    <defs>
      <Glass/>
      <clipPath id="vl-lens"><circle cx="301" cy="117" r="93"/></clipPath>
      <pattern id="vl-cells" width="112" height="54" patternUnits="userSpaceOnUse">
        {[0,1].map(row => <g key={row} transform={`translate(${row*25} ${row*27})`}>
          {[-1,0,1,2].map(i => <g key={i} transform={`translate(${i*56} 0)`}>
            <rect x="1" y="1" width="54" height="25" rx="6" fill="#d2b4ee" stroke="#643f88" strokeWidth="2"/>
            <ellipse cx="31" cy="13" rx="17" ry="9" fill="#f9e2fc"/>
            <circle cx={i%2 ? 11 : 45} cy={row ? 16 : 10} r="5" fill="#783ca0"/>
          </g>)}
        </g>)}
      </pattern>
    </defs>
    <ellipse cx="105" cy="222" rx="82" ry="8" fill="#183949" opacity=".12"/>
    <path d="M109 84C21 78 20 173 80 207" stroke="#153950" strokeWidth="29"/>
    <path d="M109 84C21 78 20 173 80 207" stroke="#508396" strokeWidth="18"/>
    <path d="M90 143h80M82 163h60" stroke="#153950" strokeWidth="9"/>
    <path d="M114 135h46" stroke="#26baae" strokeWidth="6"/>
    <path d="M35 218q0-20 21-20h97l20 20Z" fill="#245369" stroke="#10364c" strokeWidth="3"/>
    <g transform="rotate(-24 110 82)">
      <path d="M110 22v98" stroke="#15384f" strokeWidth="21"/>
      <rect x="92" y="38" width="36" height="65" rx="6" fill="url(#vl-glass)" stroke="#20516a" strokeWidth="3"/>
      <path d="M96 19h28M91 100h38" stroke="#20394b" strokeWidth="10"/>
    </g>
    <circle cx="61" cy="127" r="22" fill="#142d45"/>
    <circle cx="61" cy="127" r="14" fill="#46d6cb"/>
    <path className="vl-knob" d="M61 117v8" stroke="#10364c" strokeWidth="4"/>
    <path d="M156 135l67-76m-67 76 72 49" stroke="#397e83" strokeDasharray="4 5"/>
    <circle cx="301" cy="117" r="98" fill="#15354a"/>
    <g clipPath="url(#vl-lens)">
      <rect className="vl-slide" x="185" y="0" width="240" height="240" fill="url(#vl-cells)" transform="rotate(-20 301 117)"/>
    </g>
    <text x="300" textAnchor="middle" y="236">{active ? 'Onion epidermis' : 'Out of focus'}</text>
  </>
}

export function Circuit({ active }: SceneProps) {
  const wire = 'M199 101H82v93h99m78 0h99v-93H241'
  return <>
    <defs>
      <Glass/>
      <radialGradient id="vl-glow">
        <stop stopColor="#ffed64"/><stop offset="1" stopColor="#ffc20f" stopOpacity="0"/>
      </radialGradient>
    </defs>
    <path d={wire} stroke="#183e52" strokeWidth="7"/>
    <path d={wire} className="vl-current" stroke="#5ae9d3" strokeWidth="4" strokeDasharray="5 12"/>
    <path d="M181 194h78" className="vl-switch" stroke="#173c54" strokeWidth="8"/>
    {[181,259].map(x => <circle key={x} cx={x} cy="194" r="8" fill="#fcaf47" stroke="#13374a" strokeWidth="3"/>)}
    <text x="220" y="228" textAnchor="middle">{active ? 'Closed switch' : 'Open switch'}</text>
    <rect x="60" y="123" width="44" height="55" rx="6" fill="#205469"/>
    <path d="M60 139v-14q0-5 5-5h34q5 0 5 5v14Z" fill="#f1a649"/>
    <path d="M78 129h8m-4-4v8m-5 33h10" stroke="white" strokeWidth="3"/>
    <circle className="vl-light" cx="220" cy="64" r="90" fill="url(#vl-glow)"/>
    <path d="M201 101c0-19-19-20-19-46a38 38 0 0 1 76 0c0 26-19 27-19 46Z" fill={active ? '#ffe780' : 'url(#vl-glass)'} stroke="#194559" strokeWidth="3"/>
    <path d="M211 100l-7-44 8 9 8-9 8 9 8-9-7 44" stroke={active ? '#db7200' : '#245469'} strokeWidth="3"/>
    <path d="M194 51q1-13 16-21" stroke="white" strokeWidth="6"/>
    <path d="M203 101h34m-32 8h30m-25 8h20" stroke="#1b4356" strokeWidth="7"/>
  </>
}
