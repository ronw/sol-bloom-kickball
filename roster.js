/**
 * Sol Bloom Kickball — Character & Coach Roster Configuration
 *
 * Easy-to-edit declarative roster! You can edit any kid (or add more beyond 20) right here,
 * or tweak them visually in `roster-editor.html` and click "Export roster.js" to paste back.
 *
 * Supported appearance options:
 * - hairStyle: 'short' | 'curls' | 'braids' | 'afroPuffs' | 'ponytail' | 'messy' | 'buzz' | 'bob' | 'pigtails' | 'spiky' | 'sidePart'
 * - hat: 'none' | 'capForward' | 'capBackward' | 'beanie' | 'headband' | 'bucket'
 * - glasses: 'none' | 'round' | 'square' | 'sport'
 * - topStyle: 'tee' | 'hoodie' | 'striped' | 'ringer' | 'jersey' | 'graphicTee' | 'buttonShirt'
 * - bottomStyle: 'shorts' | 'joggers' | 'athleticSkirt' | 'cargoShorts' | 'jeans'
 * - build: 'athletic' | 'tall' | 'compact' | 'stocky' | 'adult'
 * - headShape: 'round' | 'oval' | 'square' | 'heart' | 'wide'
 * - expression: 'grin' | 'confident' | 'smirk' | 'focused' | 'cheerful' | 'coach'
 * - prop: 'none' | 'headphones' | 'cheekBandage' | 'kneeBandage' | 'wristbands' | 'scrunchies' | 'backpack' | 'fannyPack' | 'cape' | 'clipboard' | 'chain' | 'watch'
 * - emblem: 'none' | 'star' | 'bolt' | 'target' | 'heart' | 'pizza' | 'crown'
 * - jerseyNum: optional short string (e.g. '1', '10', '99') shown on jersey tops
 * - freckles: true | false
 * - stripedSocks: true | false
 *
 * Stats are on a 1–10 scale:
 * - kickPower: Exit velocity & max distance (can they reach the basketball courts or outer fence?)
 * - contact: Sweet-spot timing forgiveness & loft/aim precision
 * - speed: Baserunning speed & fielding range
 * - arm: Throw velocity & pegging accuracy
 * - pitching: Smooth-roll meter sweet-spot width & curve spin
 */

export const COACH_CONFIG = {
  id: 'coach',
  name: 'Coach',
  role: 'Umpire & Referee',
  appearance: {
    skin: '#c68e62',          // Olive skin
    hairStyle: 'coachSaltPepper',
    hairColor: '#1e2024',     // Black hair
    hairHighlight: '#9ea6b2', // Greying temple highlights
    hat: 'capForward',
    hatColor: '#25436e',      // Classic navy cap
    glasses: 'none',
    topStyle: 'buttonShirt',
    topColor: '#6a97c2',      // Collared button-down shirt
    topAccent: '#eef4fa',     // Buttons & undershirt trim
    bottomStyle: 'jeans',
    bottomColor: '#315785',   // Blue jeans
    socksColor: '#e5e7eb',
    shoeColor: '#2b2d30',
    hasWhistle: true,
    build: 'adult',
    headShape: 'square',
    expression: 'coach',
    prop: 'clipboard'
  },
  // Synthesized Coach voice clips (can be replaced anytime with custom .mp3/.wav recordings!)
  voiceClips: {
    playBall: 'audio/coach/playBall.mp3',
    strike: 'audio/coach/strike.mp3',
    strikeOut: 'audio/coach/strikeOut.mp3',
    ballWide: 'audio/coach/ballWide.mp3',
    ballBouncy: 'audio/coach/ballBouncy.mp3',
    walk: 'audio/coach/walk.mp3',
    foul: 'audio/coach/foul.mp3',
    foulBunt: 'audio/coach/foulBunt.mp3',
    foulOut: 'audio/coach/foulOut.mp3',
    out: 'audio/coach/out.mp3',
    pegOut: 'audio/coach/pegOut.mp3',
    headShotSafe: 'audio/coach/headShotSafe.mp3',
    caromOut: 'audio/coach/caromOut.mp3',
    overthrow: 'audio/coach/overthrow.mp3',
    safe: 'audio/coach/safe.mp3',
    homeRun: 'audio/coach/homeRun.mp3',
    swishHR: 'audio/coach/swishHR.mp3',
    waterBreak: 'audio/coach/waterBreak.mp3',
    gettingDark: 'audio/coach/gettingDark.mp3',
    streetlights: 'audio/coach/streetlights.mp3',
    lastLicks: 'audio/coach/lastLicks.mp3',
    toddlerOnField: 'audio/coach/toddlerOnField.mp3',
    interference: 'audio/coach/interference.mp3',
    newKid: 'audio/coach/newKid.mp3',
    kidGoingHome: 'audio/coach/kidGoingHome.mp3'
  },
  quotes: {
    playBall: ['PLAY BALL!', 'HERE WE GO, EYES READY!', 'LET\'S HAVE A CLEAN GAME!'],
    strike: ['STRIKE!', 'SMOOTH ROLL — STRIKE!', 'RIGHT DOWN BROADWAY — STRIKE!'],
    ballWide: ['BALL — OUTSIDE!', 'TOO WIDE — BALL!', 'GOOD EYE — BALL!'],
    ballBouncy: ['NO BOUNCIES — BALL!', 'BOUNCED OVER THE PLATE — BALL!', 'KEEP IT ON THE TURF — BALL!'],
    foul: ['FOUL BALL!', 'HOOKED IT FOUL!'],
    foulBunt: ['SHORT OF THE LINE — FOUL!', 'NO CHEAP BUNTS — FOUL BALL!', 'GOTTA KICK IT PAST THE LINE!'],
    foulOut: ['FIFTH FOUL — YOU\'RE OUT!', 'FIVE FOULS MAX — OUT!'],
    strikeOut: ['STRIKE THREE — YOU\'RE OUT!', 'GOT \'EM LOOKING — OUT!'],
    walk: ['BALL FOUR — TAKE YOUR BASE!'],
    out: ['OUT!', 'GOT \'EM — OUT!', 'NICE PLAY — OUT!'],
    pegOut: ['PEGGED — YOU\'RE OUT!', 'CLEAN PEG BELOW THE SHOULDERS — OUT!'],
    headShotSafe: ['HEAD SHOT — SAFE!', 'TOO HIGH! ABOVE THE SHOULDERS — SAFE!'],
    caromOut: ['CAROM CATCH — YOU\'RE OUT!', 'CLEAN OFF THE CAROM — OUT!', 'PLAYGROUND CAROM — THAT\'S AN OUT!'],
    overthrow: [
      'ONE BASE ON AN OVERTHROW!!',
      'OVERTHROW! ONE BASE ONLY — STOP RIGHT THERE!',
      'HOLD UP — ONE BASE ON AN OVERTHROW!!'
    ],
    safe: ['SAFE!', 'BEAT THE THROW — SAFE!', 'HANDS OFF — SAFE!'],
    homeRun: ['HOME RUN!!', 'OVER THE FENCE — HOME RUN!', 'THROUGH THE FENCE GAP — AUTOMATIC HOME RUN!'],
    swishHR: ['NOTHING BUT NET!! AUTOMATIC HOME RUN!', 'SWISH!! TWO POINTS AND A HOME RUN!'],
    waterBreak: ['WATER BREAK!! EVERYBODY GRAB SOME WATER!', 'WATER BREAK! HIT THE BENCHES!'],
    gettingDark: ['IT\'S GETTING DARK SOON — TWO OUTS PER SIDE!', 'SUN\'S GOING DOWN — TWO-OUT INNINGS!'],
    streetlights: ['STREETLIGHTS ARE ON — THIS IS THE LAST INNING!', 'LIGHTS ARE ON! FINISH THIS INNING!'],
    lastLicks: ['LAST LICKS!!', 'HERE WE GO — LAST LICKS!'],
    toddlerOnField: [
      'HOLD UP! {name} IS IN THE OUTFIELD!',
      'TIME OUT — SOMEBODY GRAB THEIR LITTLE {relation}!',
      'WHOA — {name} MADE IT ONTO THE TURF! GRAB YOUR {relation}!',
      'HOLD THE PITCH — SOMEBODY GRAB {name}!'
    ],
    interference: ['PLAYGROUND INTERFERENCE — DEAD BALL! TAKE ONE BASE!'],
    newKid: ['NEW PLAYER AT THE GATE! JUMP ON IN!', 'WE GOT ANOTHER KID — HOP IN LINE!'],
    kidGoingHome: ['DINNER TIME! HAVE A GOOD NIGHT!', 'PARENT\'S CALLING AT THE GATE — SEE YA TOMORROW!']
  }
};

// Configurable toddlers who hang out with parents & occasionally toddle onto the outfield!
// Edit their names & relations ('brother' | 'sister') anytime.
export const TODDLER_SIBLINGS = [
  { id: 'toddler_1', name: 'Milo', relation: 'brother' },
  { id: 'toddler_2', name: 'Pippa', relation: 'sister' }
];

export const DEFAULT_KIDS_ROSTER = [
  {
    id: 'maya',
    name: 'Maya',
    nickname: 'Rocket',
    age: 11,
    footedness: 'R',
    hasToddlerSibling: true,
    appearance: {
      skin: '#8d5838',
      hairStyle: 'braids',
      hairColor: '#1b1716',
      hat: 'headband',
      hatColor: '#f43f5e',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#f43f5e',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#e11d48',
      build: 'tall',
      headShape: 'oval',
      expression: 'confident',
      jerseyNum: '1',
      prop: 'wristbands',
      stripedSocks: true
    },
    stats: { kickPower: 9, contact: 7, speed: 8, arm: 8, pitching: 6 },
    quirk: 'Basketball-Court Bomber',
    quote: 'Watch out on the hoops court!'
  },
  {
    id: 'leo',
    name: 'Leo',
    nickname: 'Spin Doctor',
    age: 9,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#eac09e',
      hairStyle: 'curls',
      hairColor: '#4a3121',
      hat: 'capBackward',
      hatColor: '#2563eb',
      glasses: 'round',
      glassesColor: '#1e293b',
      topStyle: 'hoodie',
      topColor: '#3b82f6',
      topAccent: '#93c5fd',
      bottomStyle: 'cargoShorts',
      bottomColor: '#64748b',
      socksColor: '#dbeafe',
      shoeColor: '#1d4ed8',
      build: 'athletic',
      headShape: 'round',
      expression: 'smirk',
      prop: 'headphones',
      freckles: true
    },
    stats: { kickPower: 6, contact: 8, speed: 7, arm: 7, pitching: 10 },
    quirk: 'Smooth-Roll Curve Ace',
    quote: 'Not a single bounce—pure spin!'
  },
  {
    id: 'zoe',
    name: 'Zoe',
    nickname: 'Wheels',
    age: 8,
    footedness: 'L',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f3cfb3',
      hairStyle: 'ponytail',
      hairColor: '#b45309',
      hat: 'none',
      hatColor: '#10b981',
      glasses: 'none',
      topStyle: 'ringer',
      topColor: '#fef08a',
      topAccent: '#16a34a',
      bottomStyle: 'shorts',
      bottomColor: '#15803d',
      socksColor: '#fef9c3',
      shoeColor: '#16a34a',
      build: 'compact',
      headShape: 'heart',
      expression: 'grin',
      emblem: 'bolt',
      prop: 'scrunchies',
      freckles: true,
      stripedSocks: true
    },
    stats: { kickPower: 6, contact: 9, speed: 10, arm: 6, pitching: 7 },
    quirk: 'Blue-Track Blur',
    quote: 'Bet I beat the throw to first!'
  },
  {
    id: 'mateo',
    name: 'Mateo',
    nickname: 'El Cañón',
    age: 11,
    footedness: 'R',
    hasToddlerSibling: true,
    appearance: {
      skin: '#c48c64',
      hairStyle: 'spiky',
      hairColor: '#1c1917',
      hat: 'none',
      hatColor: '#ea580c',
      glasses: 'none',
      topStyle: 'graphicTee',
      topColor: '#ea580c',
      topAccent: '#fde047',
      bottomStyle: 'joggers',
      bottomColor: '#27272a',
      socksColor: '#ffffff',
      shoeColor: '#f97316',
      build: 'tall',
      headShape: 'square',
      expression: 'confident',
      emblem: 'bolt',
      prop: 'chain'
    },
    stats: { kickPower: 10, contact: 6, speed: 7, arm: 9, pitching: 6 },
    quirk: 'Fence-Gap Hunter',
    quote: 'Aiming straight for the handball gap!'
  },
  {
    id: 'hannah',
    name: 'Hannah',
    nickname: 'Hawkeye',
    age: 10,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'bob',
      hairColor: '#6b4226',
      hat: 'none',
      hatColor: '#8b5cf6',
      glasses: 'square',
      glassesColor: '#6d28d9',
      topStyle: 'striped',
      topColor: '#8b5cf6',
      topAccent: '#ede9fe',
      bottomStyle: 'shorts',
      bottomColor: '#312e81',
      socksColor: '#ede9fe',
      shoeColor: '#7c3aed',
      build: 'athletic',
      headShape: 'heart',
      expression: 'focused',
      prop: 'kneeBandage',
      stripedSocks: true
    },
    stats: { kickPower: 6, contact: 10, speed: 7, arm: 8, pitching: 8 },
    quirk: 'Never Kicks a Bouncy',
    quote: 'That bounced two inches—BALL!'
  },
  {
    id: 'jayden',
    name: 'Jayden',
    nickname: 'Glove',
    age: 9,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#6b3e26',
      hairStyle: 'buzz',
      hairColor: '#141210',
      hat: 'capForward',
      hatColor: '#0f766e',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#14b8a6',
      topAccent: '#ccfbf1',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#99f6e4',
      shoeColor: '#0d9488',
      build: 'athletic',
      headShape: 'square',
      expression: 'focused',
      emblem: 'star',
      prop: 'watch'
    },
    stats: { kickPower: 7, contact: 8, speed: 9, arm: 9, pitching: 7 },
    quirk: 'LF/SS Hybrid Captain',
    quote: 'Shortstop AND left field? Got \'em both!'
  },
  {
    id: 'chloe',
    name: 'Chloe',
    nickname: 'Carom Queen',
    age: 9,
    footedness: 'L',
    hasToddlerSibling: false,
    appearance: {
      skin: '#e6b89c',
      hairStyle: 'pigtails',
      hairColor: '#29201b',
      hat: 'none',
      hatColor: '#ec4899',
      glasses: 'none',
      topStyle: 'hoodie',
      topColor: '#ec4899',
      topAccent: '#fbcfe8',
      bottomStyle: 'athleticSkirt',
      bottomColor: '#1f2937',
      socksColor: '#fce7f3',
      shoeColor: '#db2777',
      build: 'athletic',
      headShape: 'heart',
      expression: 'smirk',
      prop: 'scrunchies',
      stripedSocks: true
    },
    stats: { kickPower: 7, contact: 8, speed: 8, arm: 7, pitching: 7 },
    quirk: 'Chain-Link Carom Specialist',
    quote: 'Off the fence still counts!'
  },
  {
    id: 'eli',
    name: 'Eli',
    nickname: 'Professor',
    age: 7,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f4d2b5',
      hairStyle: 'sidePart',
      hairColor: '#3f2a1d',
      hat: 'none',
      hatColor: '#0284c7',
      glasses: 'round',
      glassesColor: '#334155',
      topStyle: 'ringer',
      topColor: '#38bdf8',
      topAccent: '#0369a1',
      bottomStyle: 'cargoShorts',
      bottomColor: '#475569',
      socksColor: '#ffffff',
      shoeColor: '#0284c7',
      build: 'compact',
      headShape: 'oval',
      expression: 'focused',
      prop: 'backpack',
      freckles: true
    },
    stats: { kickPower: 5, contact: 9, speed: 7, arm: 6, pitching: 9 },
    quirk: 'Pinpoint Placement Kicker',
    quote: 'Calculated angle right past third!'
  },
  {
    id: 'nia',
    name: 'Nia',
    nickname: 'Sniper',
    age: 10,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#75462b',
      hairStyle: 'afroPuffs',
      hairColor: '#171412',
      hat: 'headband',
      hatColor: '#eab308',
      glasses: 'none',
      topStyle: 'graphicTee',
      topColor: '#eab308',
      topAccent: '#713f12',
      bottomStyle: 'joggers',
      bottomColor: '#1e293b',
      socksColor: '#fef08a',
      shoeColor: '#ca8a04',
      build: 'athletic',
      headShape: 'oval',
      expression: 'confident',
      emblem: 'target',
      prop: 'scrunchies'
    },
    stats: { kickPower: 8, contact: 7, speed: 8, arm: 10, pitching: 7 },
    quirk: 'Below-the-Waist Peg Master',
    quote: 'Don\'t test my arm between bases!'
  },
  {
    id: 'sam',
    name: 'Sam',
    nickname: 'Beanie',
    age: 7,
    footedness: 'L',
    hasToddlerSibling: true,
    appearance: {
      skin: '#ecc5a8',
      hairStyle: 'messy',
      hairColor: '#7c4728',
      hat: 'beanie',
      hatColor: '#dc2626',
      glasses: 'none',
      topStyle: 'striped',
      topColor: '#16a34a',
      topAccent: '#dcfce7',
      bottomStyle: 'shorts',
      bottomColor: '#374151',
      socksColor: '#fee2e2',
      shoeColor: '#dc2626',
      build: 'compact',
      headShape: 'wide',
      expression: 'grin',
      prop: 'cheekBandage',
      freckles: true
    },
    stats: { kickPower: 6, contact: 8, speed: 9, arm: 6, pitching: 6 },
    quirk: 'Sneaky Opposite-Field Line Drives',
    quote: 'Right down the first-base benches!'
  },
  {
    id: 'sofia',
    name: 'Sofia',
    nickname: 'Swish',
    age: 10,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#d39e76',
      hairStyle: 'ponytail',
      hairColor: '#271a12',
      hat: 'capForward',
      hatColor: '#7c3aed',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#6366f1',
      topAccent: '#fde047',
      bottomStyle: 'shorts',
      bottomColor: '#1e1b4b',
      socksColor: '#e0e7ff',
      shoeColor: '#4f46e5',
      build: 'tall',
      headShape: 'oval',
      expression: 'confident',
      jerseyNum: '23',
      prop: 'wristbands',
      stripedSocks: true
    },
    stats: { kickPower: 9, contact: 8, speed: 7, arm: 8, pitching: 7 },
    quirk: 'High-Arc Hoop Shooter',
    quote: 'Calling backboard on the upper court!'
  },
  {
    id: 'noah',
    name: 'Noah',
    nickname: 'Brick Wall',
    age: 10,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#eab996',
      hairStyle: 'short',
      hairColor: '#5c3c24',
      hat: 'capBackward',
      hatColor: '#334155',
      glasses: 'sport',
      glassesColor: '#0ea5e9',
      topStyle: 'hoodie',
      topColor: '#475569',
      topAccent: '#cbd5e1',
      bottomStyle: 'cargoShorts',
      bottomColor: '#1e293b',
      socksColor: '#f1f5f9',
      shoeColor: '#334155',
      build: 'stocky',
      headShape: 'square',
      expression: 'focused',
      prop: 'kneeBandage'
    },
    stats: { kickPower: 8, contact: 7, speed: 6, arm: 9, pitching: 8 },
    quirk: 'All-Star Home-Plate Catcher',
    quote: 'Nobody sneaks home on my watch!'
  },
  {
    id: 'ruby',
    name: 'Ruby',
    nickname: 'Spark',
    age: 6,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f7d8c4',
      hairStyle: 'curls',
      hairColor: '#c2410c',
      hat: 'none',
      hatColor: '#f97316',
      glasses: 'round',
      glassesColor: '#e11d48',
      topStyle: 'tee',
      topColor: '#fb7185',
      topAccent: '#fff1f2',
      bottomStyle: 'shorts',
      bottomColor: '#334155',
      socksColor: '#ffe4e6',
      shoeColor: '#e11d48',
      build: 'compact',
      headShape: 'round',
      expression: 'grin',
      emblem: 'heart',
      prop: 'cape',
      freckles: true
    },
    stats: { kickPower: 5, contact: 9, speed: 9, arm: 6, pitching: 7 },
    quirk: '4-Square Chalk Dodger',
    quote: 'Last licks is my favorite inning!'
  },
  {
    id: 'miles',
    name: 'Miles',
    nickname: 'Jet',
    age: 9,
    footedness: 'L',
    hasToddlerSibling: false,
    appearance: {
      skin: '#7f4d30',
      hairStyle: 'curls',
      hairColor: '#171412',
      hat: 'none',
      hatColor: '#22c55e',
      glasses: 'none',
      topStyle: 'ringer',
      topColor: '#22c55e',
      topAccent: '#14532d',
      bottomStyle: 'joggers',
      bottomColor: '#18181b',
      socksColor: '#dcfce7',
      shoeColor: '#16a34a',
      build: 'tall',
      headShape: 'oval',
      expression: 'smirk',
      emblem: 'bolt',
      prop: 'headphones'
    },
    stats: { kickPower: 7, contact: 7, speed: 10, arm: 7, pitching: 6 },
    quirk: 'Diving Outfield Acrobat',
    quote: 'If it stays inside the fence, I\'ve got it!'
  },
  {
    id: 'ari',
    name: 'Ari',
    nickname: 'Clutch',
    age: 9,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#d9a782',
      hairStyle: 'messy',
      hairColor: '#221c18',
      hat: 'bucket',
      hatColor: '#f59e0b',
      glasses: 'none',
      topStyle: 'graphicTee',
      topColor: '#0284c7',
      topAccent: '#fef08a',
      bottomStyle: 'shorts',
      bottomColor: '#1e3a8a',
      socksColor: '#fef3c7',
      shoeColor: '#d97706',
      build: 'athletic',
      headShape: 'wide',
      expression: 'confident',
      emblem: 'pizza',
      prop: 'fannyPack'
    },
    stats: { kickPower: 8, contact: 8, speed: 7, arm: 7, pitching: 8 },
    quirk: 'Streetlight Walk-Off Hero',
    quote: 'Streetlights on? Time to shine!'
  },
  {
    id: 'lena',
    name: 'Lena',
    nickname: 'Breeze',
    age: 6,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f2ccb0',
      hairStyle: 'braids',
      hairColor: '#854d0e',
      hat: 'none',
      hatColor: '#06b6d4',
      glasses: 'none',
      topStyle: 'striped',
      topColor: '#06b6d4',
      topAccent: '#ecfeff',
      bottomStyle: 'athleticSkirt',
      bottomColor: '#0f172a',
      socksColor: '#cffafe',
      shoeColor: '#0891b2',
      build: 'compact',
      headShape: 'heart',
      expression: 'cheerful',
      prop: 'cheekBandage',
      stripedSocks: true
    },
    stats: { kickPower: 6, contact: 8, speed: 8, arm: 7, pitching: 9 },
    quirk: 'Changeup Whisperer',
    quote: 'Slow roller right across the corner!'
  },
  {
    id: 'devon',
    name: 'Devon',
    nickname: 'Thunder',
    age: 11,
    footedness: 'L',
    hasToddlerSibling: false,
    appearance: {
      skin: '#5f3721',
      hairStyle: 'spiky',
      hairColor: '#12100e',
      hat: 'headband',
      hatColor: '#38bdf8',
      glasses: 'sport',
      glassesColor: '#f43f5e',
      topStyle: 'jersey',
      topColor: '#1e293b',
      topAccent: '#38bdf8',
      bottomStyle: 'shorts',
      bottomColor: '#0f172a',
      socksColor: '#bae6fd',
      shoeColor: '#0284c7',
      build: 'stocky',
      headShape: 'square',
      expression: 'confident',
      jerseyNum: '99',
      prop: 'chain'
    },
    stats: { kickPower: 10, contact: 7, speed: 8, arm: 8, pitching: 5 },
    quirk: 'Right-Field Porch Crusher',
    quote: 'Over the benches!'
  },
  {
    id: 'talia',
    name: 'Talia',
    nickname: 'Ace',
    age: 9,
    footedness: 'R',
    hasToddlerSibling: true,
    appearance: {
      skin: '#cfa07d',
      hairStyle: 'bob',
      hairColor: '#1f1a17',
      hat: 'capForward',
      hatColor: '#e11d48',
      glasses: 'none',
      topStyle: 'hoodie',
      topColor: '#10b981',
      topAccent: '#d1fae5',
      bottomStyle: 'joggers',
      bottomColor: '#1f2937',
      socksColor: '#ffffff',
      shoeColor: '#059669',
      build: 'athletic',
      headShape: 'round',
      expression: 'grin',
      prop: 'watch'
    },
    stats: { kickPower: 7, contact: 9, speed: 8, arm: 8, pitching: 8 },
    quirk: 'Five-Tool Playground Regular',
    quote: 'Hold on, my little brother is near center field!'
  },
  {
    id: 'owen',
    name: 'Owen',
    nickname: 'Scoot',
    age: 7,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d4bc',
      hairStyle: 'short',
      hairColor: '#a16207',
      hat: 'capBackward',
      hatColor: '#f97316',
      glasses: 'square',
      glassesColor: '#1e293b',
      topStyle: 'tee',
      topColor: '#84cc16',
      topAccent: '#ecfccb',
      bottomStyle: 'cargoShorts',
      bottomColor: '#3f3f46',
      socksColor: '#ecfccb',
      shoeColor: '#65a30d',
      build: 'compact',
      headShape: 'wide',
      expression: 'grin',
      emblem: 'star',
      prop: 'backpack',
      freckles: true
    },
    stats: { kickPower: 6, contact: 8, speed: 9, arm: 7, pitching: 6 },
    quirk: 'Late-Arrival Sparkplug',
    quote: 'Just locked my scooter at the rack—who needs one?'
  },
  {
    id: 'simone',
    name: 'Simone',
    nickname: 'Laser',
    age: 10,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#855235',
      hairStyle: 'ponytail',
      hairColor: '#1a1615',
      hat: 'none',
      hatColor: '#a855f7',
      glasses: 'round',
      glassesColor: '#f59e0b',
      topStyle: 'graphicTee',
      topColor: '#a855f7',
      topAccent: '#fef08a',
      bottomStyle: 'shorts',
      bottomColor: '#1e1b4b',
      socksColor: '#f3e8ff',
      shoeColor: '#9333ea',
      build: 'tall',
      headShape: 'heart',
      expression: 'smirk',
      emblem: 'crown',
      prop: 'fannyPack',
      stripedSocks: true
    },
    stats: { kickPower: 8, contact: 9, speed: 7, arm: 9, pitching: 8 },
    quirk: 'Line-Drive Gap Splitter',
    quote: 'Splitting the gap to the hopscotch court!'
  }
];

const STORAGE_KEY = 'sol_bloom_custom_roster_v1';

/**
 * Loads the active roster & Coach config, merging any edits saved in the in-browser Roster Editor.
 */
export function loadActiveRoster() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.kids) && parsed.kids.length >= 12) {
        const mergedClips = { ...COACH_CONFIG.voiceClips };
        if (parsed.coach?.voiceClips) {
          for (const [k, v] of Object.entries(parsed.coach.voiceClips)) {
            if (v) mergedClips[k] = v;
          }
        }
        const defaultById = new Map(DEFAULT_KIDS_ROSTER.map((k) => [k.id, k]));
        const mergedKids = parsed.kids.map((kid) => {
          const def = defaultById.get(kid.id);
          return def
            ? { ...kid, appearance: { ...def.appearance, ...(kid.appearance || {}) } }
            : kid;
        });
        return {
          coach: {
            ...COACH_CONFIG,
            ...(parsed.coach || {}),
            appearance: { ...COACH_CONFIG.appearance, ...(parsed.coach?.appearance || {}) },
            voiceClips: mergedClips
          },
          kids: mergedKids
        };
      }
    }
  } catch (_) {
    // Fall back to default roster
  }
  return {
    coach: structuredClone(COACH_CONFIG),
    kids: structuredClone(DEFAULT_KIDS_ROSTER)
  };
}

export function saveCustomRoster(coach, kids) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ coach, kids }));
    return true;
  } catch (_) {
    return false;
  }
}

export function resetCustomRoster() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (_) {}
}
