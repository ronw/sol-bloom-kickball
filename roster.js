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
 * - topStyle: 'tee' | 'polo' | 'hoodie' | 'striped' | 'rainbow' | 'ringer' | 'jersey' | 'graphicTee' | 'buttonShirt'
 * - bottomStyle: 'shorts' | 'joggers' | 'athleticSkirt' | 'cargoShorts' | 'jeans'
 * - build: 'athletic' | 'tall' | 'compact' | 'stocky' | 'adult'
 * - headShape: 'round' | 'oval' | 'square' | 'heart' | 'wide'
 * - expression: 'grin' | 'cheerful' | 'confident' | 'smirk' | 'focused' | 'serious'
 * - prop: 'none' | 'headphones' | 'cheekBandage' | 'kneeBandage' | 'wristbands' | 'scrunchies' | 'backpack' | 'fannyPack' | 'cape' | 'clipboard' | 'chain' | 'watch'
 * - emblem: 'none' | 'star' | 'bolt' | 'target' | 'heart' | 'pizza' | 'crown'
 * - jerseyNum: optional short string (e.g. '1', '10', '99') shown on jersey tops
 * - freckles: true | false
 * - stripedSocks: true | false
 * - tuckedIn: true | false
 * - earrings: true | false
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
  name: 'Coach J',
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
    expression: 'serious',
    prop: 'chain'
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
    kidGoingHome: ['DINNER TIME! HAVE A GOOD NIGHT!', 'PARENT\'S CALLING AT THE GATE — SEE YA TOMORROW!'],
    coachFielding: [
      'SHORT A PLAYER? COACH J\'S GOT THE OUTFIELD!',
      'I\'LL STEP IN ON DEFENSE — STILL CALLING BALLS AND STRIKES!',
      'ALRIGHT, COACH J IS COVERING THE GAP — PLAY BALL!'
    ]
  }
};

// Configurable toddlers who hang out with parents & occasionally toddle onto the outfield!
// Edit their names, relations ('brother' | 'sister'), & appearances anytime here or in roster-editor.html.
export const TODDLER_SIBLINGS = [
  {
    id: 'toddler_mikey',
    name: 'Mikey',
    relation: 'brother',
    age: 4,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'messy',
      hairColor: '#e6c25b',
      hat: 'capBackward',
      hatColor: '#ef4444',
      glasses: 'none',
      topStyle: 'striped',
      topColor: '#ef4444',
      topAccent: '#fef08a',
      bottomStyle: 'shorts',
      bottomColor: '#2563eb',
      socksColor: '#ffffff',
      shoeColor: '#f97316',
      headShape: 'round',
      expression: 'grin'
    }
  },
  {
    id: 'toddler_lina',
    name: 'Lina',
    relation: 'sister',
    age: 3.5,
    appearance: {
      skin: '#e8be9e',
      hairStyle: 'pigtails',
      hairColor: '#3f2a1d',
      hat: 'none',
      hatColor: '#f472b6',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#fb7185',
      topAccent: '#fff1f2',
      bottomStyle: 'shorts',
      bottomColor: '#38bdf8',
      socksColor: '#ffffff',
      shoeColor: '#facc15',
      headShape: 'round',
      expression: 'cheerful'
    }
  },
  {
    id: 'toddler_davy',
    name: 'Davy',
    relation: 'brother',
    age: 3,
    appearance: {
      skin: '#f3cfb3',
      hairStyle: 'curls',
      hairColor: '#c9a23f',
      hat: 'none',
      hatColor: '#22c55e',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#22c55e',
      topAccent: '#dcfce7',
      bottomStyle: 'shorts',
      bottomColor: '#1d4ed8',
      socksColor: '#ffffff',
      shoeColor: '#ef4444',
      headShape: 'round',
      expression: 'grin'
    }
  },
  {
    id: 'toddler_sammy',
    name: 'Sammy',
    relation: 'brother',
    age: 3,
    appearance: {
      skin: '#f7d8c4',
      hairStyle: 'messy',
      hairColor: '#141210',
      hat: 'none',
      hatColor: '#facc15',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#facc15',
      topAccent: '#fef9c3',
      bottomStyle: 'shorts',
      bottomColor: '#dc2626',
      socksColor: '#ffffff',
      shoeColor: '#f97316',
      headShape: 'round',
      expression: 'smirk'
    }
  }
];

export const DEFAULT_KIDS_ROSTER = [
  // --- Playground Regulars (always prioritized in the active game rotation) ---
  {
    id: 'buzz_e',
    name: 'Buzz E',
    nickname: 'Groove',
    age: 9,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    preferredPositions: ['3B', '3B', '3B', '2B', 'OF'],
    appearance: {
      skin: '#f2ccb0',
      hairStyle: 'messy',
      hairColor: '#5c3c24',
      hat: 'none',
      hatColor: '#f43f5e',
      glasses: 'none',
      topStyle: 'rainbow',
      topColor: '#f43f5e',
      topAccent: '#facc15',
      bottomStyle: 'joggers',
      bottomColor: '#242829',
      socksColor: '#fde047',
      shoeColor: '#f97316',
      build: 'athletic',
      headShape: 'heart',
      expression: 'smirk',
      prop: 'none',
      stripedSocks: false
    },
    stats: { kickPower: 7, contact: 7, speed: 8, arm: 6, pitching: 6 },
    quirk: 'Outfield Dance Machine',
    quote: 'Wait—was that a fly ball? I was groovin\'!'
  },
  {
    id: 'jonny_dave',
    name: 'Jonny Dave',
    nickname: 'Coach\'s Kid',
    age: 9,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: true,
    appearance: {
      skin: '#e8be9e',
      hairStyle: 'sidePart',
      hairColor: '#31241c',
      hat: 'capForward',
      hatColor: '#113073',
      glasses: 'none',
      topStyle: 'ringer',
      topColor: '#3a79f8',
      topAccent: '#1d4ed8',
      bottomStyle: 'joggers',
      bottomColor: '#334155',
      socksColor: '#ffffff',
      shoeColor: '#2563eb',
      build: 'athletic',
      headShape: 'wide',
      expression: 'grin',
      prop: 'none',
      tuckedIn: true,
      stripedSocks: true
    },
    stats: { kickPower: 7, contact: 8, speed: 8, arm: 7, pitching: 7 },
    quirk: 'Always-Tucked-In Bestie',
    quote: 'Dad, Lina wandered onto the field again!'
  },
  {
    id: 'elias',
    name: 'Elias',
    nickname: 'Shorts Weather',
    age: 10,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f3cfb3',
      hairStyle: 'short',
      hairColor: '#8c6239',
      hat: 'none',
      hatColor: '#16a34a',
      glasses: 'none',
      topStyle: 'polo',
      topColor: '#f8fafc',
      topAccent: '#cbd5e1',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#15803d',
      build: 'athletic',
      headShape: 'oval',
      expression: 'confident',
      prop: 'none'
    },
    stats: { kickPower: 8, contact: 8, speed: 8, arm: 7, pitching: 7 },
    quirk: 'Shorts & T-Shirt All Year',
    quote: 'Forty degrees out? Still shorts weather!'
  },
  {
    id: 'harry',
    name: 'Harry',
    nickname: 'Daydream',
    age: 9,
    footedness: 'L',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#ecc5a8',
      hairStyle: 'curls',
      hairColor: '#815f4b',
      hat: 'none',
      hatColor: '#6366f1',
      glasses: 'none',
      topStyle: 'hoodie',
      topColor: '#6366f1',
      topAccent: '#c7d2fe',
      bottomStyle: 'joggers',
      bottomColor: '#334155',
      socksColor: '#e0e7ff',
      shoeColor: '#4f46e5',
      build: 'athletic',
      headShape: 'round',
      expression: 'smirk',
      prop: 'headphones'
    },
    stats: { kickPower: 7, contact: 7, speed: 6, arm: 7, pitching: 6 },
    quirk: 'Mid-Inning Zone-Out',
    quote: 'Wait, is it still our turn? I\'m kinda bored.'
  },
  {
    id: 'basher',
    name: 'Basher',
    nickname: 'The Ringer',
    age: 11,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    preferredPositions: ['P'],
    appearance: {
      skin: '#f9e2d2',
      hairStyle: 'spiky',
      hairColor: '#2b1e16',
      hat: 'capBackward',
      hatColor: '#dc2626',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#dc2626',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#b91c1c',
      build: 'tall',
      headShape: 'square',
      expression: 'serious',
      jerseyNum: '1',
      prop: 'wristbands',
      stripedSocks: true
    },
    stats: { kickPower: 10, contact: 9, speed: 8, arm: 9, pitching: 10 },
    quirk: 'Little League Pitching Ace',
    quote: 'Bad call, Coach J!'
  },
  {
    id: 'suzy',
    name: 'Suzy',
    nickname: 'Sunny',
    age: 11,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'bob',
      hairColor: '#e6c25b',
      hat: 'none',
      hatColor: '#f472b6',
      glasses: 'none',
      topStyle: 'ringer',
      topColor: '#f472b6',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#fce7f3',
      shoeColor: '#db2777',
      build: 'stocky',
      headShape: 'heart',
      expression: 'cheerful',
      prop: 'none',
      stripedSocks: true
    },
    stats: { kickPower: 8, contact: 8, speed: 8, arm: 8, pitching: 7 },
    quirk: 'Clutch Outfield Veteran',
    quote: 'Deep center? I\'ve got it covered!'
  },
  {
    id: 'ali',
    name: 'Ali',
    nickname: 'Good Sport',
    age: 10,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: true,
    appearance: {
      skin: '#e6b89c',
      hairStyle: 'ponytail',
      hairColor: '#1e1916',
      hat: 'none',
      hatColor: '#8b5cf6',
      glasses: 'none',
      topStyle: 'graphicTee',
      topColor: '#8b5cf6',
      topAccent: '#fef08a',
      bottomStyle: 'joggers',
      bottomColor: '#27272a',
      socksColor: '#ede9fe',
      shoeColor: '#7c3aed',
      build: 'slim',
      heightScale: 1.1,
      headShape: 'oval',
      expression: 'grin',
      emblem: 'heart',
      prop: 'scrunchies'
    },
    stats: { kickPower: 4, contact: 4, speed: 5, arm: 4, pitching: 4 },
    quirk: 'Here for the Vibes',
    quote: 'Hey, at least I didn\'t kick it backwards!'
  },
  {
    id: 'mira',
    name: 'Mira',
    nickname: 'Flip',
    age: 10,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#cfa07d',
      hairStyle: 'ponytail',
      hairColor: '#141210',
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
      build: 'athletic',
      heightScale: 0.88,
      headShape: 'heart',
      expression: 'cheerful',
      prop: 'scrunchies',
      stripedSocks: true,
      earrings: true
    },
    stats: { kickPower: 7, contact: 8, speed: 9, arm: 7, pitching: 7 },
    quirk: 'Outfield Cartwheel Pro',
    quote: 'Watch me cartwheel across second base!'
  },
  {
    id: 'judy',
    name: 'Judy',
    nickname: 'Tumble',
    age: 8,
    footedness: 'L',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#d39e76',
      hairStyle: 'pigtails',
      hairColor: '#141210',
      hat: 'none',
      hatColor: '#ec4899',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#ec4899',
      topAccent: '#fce7f3',
      bottomStyle: 'athleticSkirt',
      bottomColor: '#1e293b',
      socksColor: '#fce7f3',
      shoeColor: '#db2777',
      build: 'stocky',
      heightScale: 0.86,
      headShape: 'round',
      expression: 'grin',
      emblem: 'star',
      prop: 'scrunchies',
      stripedSocks: true
    },
    stats: { kickPower: 6, contact: 7, speed: 9, arm: 6, pitching: 6 },
    quirk: 'Cartwheel Sister Duo',
    quote: 'Mira, let\'s do a double cartwheel!'
  },
  {
    id: 'matt_n',
    name: 'Matt N',
    nickname: 'Big Bro',
    age: 12,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: true,
    appearance: {
      skin: '#eac09e',
      hairStyle: 'short',
      hairColor: '#3b281c',
      hat: 'none',
      hatColor: '#2563eb',
      glasses: 'none',
      topStyle: 'buttonShirt',
      topColor: '#f8fafc',
      topAccent: '#cbd5e1',
      bottomStyle: 'jeans',
      bottomColor: '#1e3a5f',
      socksColor: '#ffffff',
      shoeColor: '#1d4ed8',
      build: 'tall',
      headShape: 'square',
      expression: 'confident',
      prop: 'watch'
    },
    stats: { kickPower: 9, contact: 8, speed: 8, arm: 9, pitching: 7 },
    quirk: 'Mikey-Wrangler & Big Kicker',
    quote: 'Hang on, gotta get Mikey off the infield!'
  },
  {
    id: 'elle',
    name: 'Elle',
    nickname: 'Sparkplug',
    age: 8,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: true,
    appearance: {
      skin: '#ecc5a8',
      hairStyle: 'braids',
      hairColor: '#4a3121',
      hat: 'none',
      hatColor: '#f59e0b',
      glasses: 'none',
      topStyle: 'graphicTee',
      topColor: '#f59e0b',
      topAccent: '#fef3c7',
      bottomStyle: 'shorts',
      bottomColor: '#334155',
      socksColor: '#fef3c7',
      shoeColor: '#d97706',
      build: 'stocky',
      headShape: 'heart',
      expression: 'cheerful',
      emblem: 'bolt',
      prop: 'kneeBandage'
    },
    stats: { kickPower: 6, contact: 8, speed: 8, arm: 6, pitching: 7 },
    quirk: 'Fast Feet, Wild Little Bro',
    quote: 'Dad! Mikey\'s scooting onto the turf again!'
  },
  {
    id: 'carl_b',
    name: 'Carl B',
    nickname: 'All-Star',
    age: 9,
    footedness: 'R',
    isRegular: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f4d2b5',
      hairStyle: 'short',
      hairColor: '#9c6b3b',
      hat: 'capForward',
      hatColor: '#0284c7',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#0284c7',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#0369a1',
      build: 'athletic',
      headShape: 'oval',
      expression: 'focused',
      jerseyNum: '7',
      prop: 'wristbands',
      stripedSocks: true
    },
    stats: { kickPower: 8, contact: 9, speed: 8, arm: 9, pitching: 8 },
    quirk: 'Little League All-Star',
    quote: 'Two outs, eyes on the ball — let\'s turn two!'
  },
  {
    id: 'john_o',
    name: 'John O',
    nickname: 'Lefty',
    age: 8,
    footedness: 'L',
    isRegular: true,
    hasToddlerSibling: true,
    appearance: {
      skin: '#f7d8c4',
      hairStyle: 'short',
      hairColor: '#141210',
      hat: 'none',
      hatColor: '#ef4444',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#ef4444',
      topAccent: '#fee2e2',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#dc2626',
      build: 'slim',
      heightScale: 1.14,
      headShape: 'round',
      expression: 'grin',
      emblem: 'none',
      prop: 'none'
    },
    stats: { kickPower: 7, contact: 8, speed: 8, arm: 7, pitching: 6 },
    quirk: 'Lefty Line-Drive Kicker',
    quote: 'Sammy, stop yelling "Bock!" at the parents!'
  },
  // --- Occasional Playground Visitors & Random Drop-Ins (fill out teams & arrive through the gate) ---
  {
    id: 'mikhail',
    name: 'Mikhail',
    nickname: 'All-Sports',
    age: 9,
    footedness: 'R',
    isRegular: false,
    isKnownKid: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'short',
      hairColor: '#1c1816',
      hat: 'none',
      hatColor: '#0284c7',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#0284c7',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#0284c7',
      build: 'tall',
      heightScale: 1.06,
      headShape: 'oval',
      expression: 'confident',
      jerseyNum: '12',
      prop: 'wristbands',
      stripedSocks: true
    },
    stats: { kickPower: 8, contact: 8, speed: 9, arm: 8, pitching: 7 },
    quirk: 'Multi-Sport Athlete',
    quote: 'Just came from soccer practice — put me anywhere!'
  },
  {
    id: 'shaker',
    name: 'Shaker',
    nickname: 'Little Bro',
    age: 6,
    footedness: 'R',
    isRegular: false,
    isKnownKid: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'messy',
      hairColor: '#1c1816',
      hat: 'none',
      hatColor: '#22c55e',
      glasses: 'none',
      topStyle: 'tee',
      topColor: '#22c55e',
      topAccent: '#dcfce7',
      bottomStyle: 'shorts',
      bottomColor: '#334155',
      socksColor: '#ffffff',
      shoeColor: '#16a34a',
      build: 'compact',
      headShape: 'round',
      expression: 'grin',
      emblem: 'bolt',
      prop: 'none'
    },
    stats: { kickPower: 5, contact: 7, speed: 8, arm: 5, pitching: 5 },
    quirk: 'Mikhail\'s Energetic Little Bro',
    quote: 'My turn to kick! Watch this!'
  },
  {
    id: 'lydia',
    name: 'Lydia',
    nickname: 'Pink Lightning',
    age: 9,
    footedness: 'R',
    isRegular: false,
    isKnownKid: true,
    hasToddlerSibling: false,
    appearance: {
      skin: '#f5d5be',
      hairStyle: 'ponytail',
      hairColor: '#e6c25b',
      hat: 'headband',
      hatColor: '#ec4899',
      glasses: 'none',
      topStyle: 'hoodie',
      topColor: '#f472b6',
      topAccent: '#fce7f3',
      bottomStyle: 'athleticSkirt',
      bottomColor: '#be185d',
      socksColor: '#fce7f3',
      shoeColor: '#ec4899',
      build: 'tall',
      heightScale: 1.08,
      headShape: 'heart',
      expression: 'cheerful',
      prop: 'scrunchies'
    },
    stats: { kickPower: 7, contact: 8, speed: 8, arm: 7, pitching: 7 },
    quirk: 'Former Classmate Drop-In',
    quote: 'Hey everybody! Save me a spot in the lineup!'
  },
  {
    id: 'maya',
    name: 'Maya',
    nickname: 'Rocket',
    age: 11,
    footedness: 'R',
    hasToddlerSibling: false,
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
      jerseyNum: '10',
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
    hasToddlerSibling: false,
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
    hasToddlerSibling: false,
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
    hasToddlerSibling: false,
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
        const savedIds = new Set(parsed.kids.map((k) => k.id));
        const mergedKids = parsed.kids.map((kid) => {
          const def = defaultById.get(kid.id);
          return def
            ? { ...def, ...kid, appearance: { ...def.appearance, ...(kid.appearance || {}) } }
            : kid;
        });
        // Automatically pull in any newly added default regulars or named visitors not yet in localStorage
        const newKids = DEFAULT_KIDS_ROSTER
          .filter((k) => (k.isRegular || k.isKnownKid) && !savedIds.has(k.id))
          .map((k) => structuredClone(k));
        if (newKids.length > 0) {
          let insertIdx = mergedKids.findIndex((k) => !k.isRegular);
          if (insertIdx === -1) insertIdx = mergedKids.length;
          mergedKids.splice(insertIdx, 0, ...newKids);
        }
        const defaultToddlersById = new Map(TODDLER_SIBLINGS.map((t) => [t.id, t]));
        const savedToddlers = Array.isArray(parsed.toddlers) ? parsed.toddlers : [];
        const savedToddlerIds = new Set(savedToddlers.map((t) => t.id));
        const mergedToddlers = savedToddlers.map((t) => {
          const def = defaultToddlersById.get(t.id);
          return def
            ? { ...def, ...t, appearance: { ...def.appearance, ...(t.appearance || {}) } }
            : t;
        });
        for (const def of TODDLER_SIBLINGS) {
          if (!savedToddlerIds.has(def.id)) mergedToddlers.push(structuredClone(def));
        }
        return {
          coach: {
            ...COACH_CONFIG,
            ...(parsed.coach || {}),
            appearance: { ...COACH_CONFIG.appearance, ...(parsed.coach?.appearance || {}) },
            voiceClips: mergedClips,
            quotes: { ...COACH_CONFIG.quotes, ...(parsed.coach?.quotes || {}) }
          },
          kids: mergedKids,
          toddlers: mergedToddlers
        };
      }
    }
  } catch (_) {
    // Fall back to default roster
  }
  return {
    coach: structuredClone(COACH_CONFIG),
    kids: structuredClone(DEFAULT_KIDS_ROSTER),
    toddlers: structuredClone(TODDLER_SIBLINGS)
  };
}

export function saveCustomRoster(coach, kids, toddlers = TODDLER_SIBLINGS) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ coach, kids, toddlers }));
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
