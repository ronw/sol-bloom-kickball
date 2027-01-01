/**
 * Sol Bloom Kickball — Living Playground Background NPCs, Toddlers & Particles
 *
 * Includes:
 * - Outfield parents milling around & chatting (some completely ignoring the game)
 * - 3–4yo toddlers who occasionally wander into the outfield (paused by Coach's whistle while retrieved!)
 * - Active pickup basketball players on the left half-courts
 * - Random kids riding bikes, scooters, or jogging around the blue running track
 * - Rare playground interference (live ricochets or Coach's dead-ball interference call)
 * - Sidewalk dog-walkers, scattering pigeons, hopscotch/4-square chalk puffs & tree leaf bursts
 */

import { BLUE_TRACK_WAYPOINTS, BASKETBALL_HOOPS, GATE_ENTRY_SPOT } from '../world/PlaygroundMap.js';
import { TODDLER_SIBLINGS, loadActiveRoster } from '../../roster.js';
import { drawCharacter } from './KidRenderer.js';

const PARENT_PALETTES = [
  { skin: '#e8be9e', hairStyle: 'bob', hairColor: '#3f2a1d', topStyle: 'hoodie', topColor: '#475569', bottomStyle: 'jeans', bottomColor: '#1e3a8a', shoeColor: '#f8fafc' },
  { skin: '#8d5838', hairStyle: 'short', hairColor: '#18181b', topStyle: 'buttonShirt', topColor: '#0f766e', bottomStyle: 'jeans', bottomColor: '#334155', shoeColor: '#1e293b', glasses: 'square' },
  { skin: '#f3cfb3', hairStyle: 'ponytail', hairColor: '#b45309', topStyle: 'striped', topColor: '#be123c', topAccent: '#ffe4e6', bottomStyle: 'joggers', bottomColor: '#1f2937', shoeColor: '#e11d48' },
  { skin: '#c48c64', hairStyle: 'curls', hairColor: '#27201c', topStyle: 'tee', topColor: '#ca8a04', bottomStyle: 'jeans', bottomColor: '#1e293b', shoeColor: '#fef08a', glasses: 'round' },
  { skin: '#6b3e26', hairStyle: 'braids', hairColor: '#141210', topStyle: 'hoodie', topColor: '#6d28d9', bottomStyle: 'jeans', bottomColor: '#1e1b4b', shoeColor: '#ede9fe' },
  { skin: '#eac09e', hairStyle: 'sidePart', hairColor: '#52525b', topStyle: 'buttonShirt', topColor: '#64748b', bottomStyle: 'cargoShorts', bottomColor: '#44403c', shoeColor: '#292524' }
];

const TODDLER_PALETTES = [
  // Mikey (4yo boy, Matt N & Elle's wild little brother)
  { skin: '#eac09e', hairStyle: 'messy', hairColor: '#4a3121', hat: 'bikeHelmet', hatColor: '#ef4444', topStyle: 'polo', topColor: '#f8fafc', topAccent: '#cbd5e1', bottomStyle: 'shorts', bottomColor: '#2563eb', shoeColor: '#f97316' },
  // Lina (3.5yo girl, Jonny Dave's little sister & Coach J's daughter)
  { skin: '#e8be9e', hairStyle: 'pigtails', hairColor: '#3f2a1d', hat: 'none', hatColor: '#f472b6', topStyle: 'tee', topColor: '#fb7185', topAccent: '#fff1f2', bottomStyle: 'shorts', bottomColor: '#38bdf8', shoeColor: '#facc15' },
  // Davy (3yo boy, Ali's little brother with super curly red hair)
  { skin: '#f3cfb3', hairStyle: 'curls', hairColor: '#c2410c', hat: 'none', hatColor: '#22c55e', topStyle: 'tee', topColor: '#22c55e', topAccent: '#dcfce7', bottomStyle: 'shorts', bottomColor: '#1d4ed8', shoeColor: '#ef4444' },
  // Sammy (3yo wild chicken-impersonating brother of John O)
  { skin: '#f7d8c4', hairStyle: 'messy', hairColor: '#70573e', hat: 'none', hatColor: '#facc15', topStyle: 'tee', topColor: '#facc15', topAccent: '#fef9c3', bottomStyle: 'shorts', bottomColor: '#dc2626', shoeColor: '#f97316' },
  // Celia (4yo little sister of Charles & Maia)
  { skin: '#f5d5be', hairStyle: 'pigtails', hairColor: '#9c6b3b', hat: 'none', hatColor: '#38bdf8', topStyle: 'tee', topColor: '#a78bfa', topAccent: '#ede9fe', bottomStyle: 'shorts', bottomColor: '#334155', shoeColor: '#38bdf8' }
];

export class BackgroundLife {
  constructor() {
    this.time = 0;
    this.particles = [];
    this.interferenceCooldown = 0;
    this.toddlerEventCount = 0;
    this.activeToddlerWander = null; // { toddler, chaser, phase: 'wandering' | 'retrieving' | 'returning', targetX, targetY }
    this.gateParentCaller = null;    // { x, y, appearance, kidName, timer }

    this._initParentsAndToddlers();
    this._initBasketballPlayers();
    this._initTrackRiders();
    this._initOutfieldParkKids();
    this._initPigeonsAndSidewalk();
  }

  _initParentsAndToddlers() {
    // North-side parent clusters inside the fence by the outfield benches (y≈148..151, north of the blue track),
    // plus parents hanging out by the upper-left playground benches (bench_ul1 / bench_ul2).
    this.parents = [
      // Pair chatting just west of bench_t1 (ignoring the game!)
      { x: 920, y: 150, facing: 1, ignoringGame: true, chatPhase: 0.2, northOutfield: true, appearance: PARENT_PALETTES[0] },
      { x: 954, y: 151, facing: -1, ignoringGame: true, chatPhase: 1.9, northOutfield: true, appearance: PARENT_PALETTES[1] },
      // Parent between bench_t1 & bench_t2 casually watching the game
      { x: 1072, y: 148, facing: 1, ignoringGame: false, chatPhase: 1.2, northOutfield: true, appearance: PARENT_PALETTES[5] },
      // Pair chatting between bench_t2 & bench_t3 (ignoring the game!)
      { x: 1235, y: 150, facing: 1, ignoringGame: true, chatPhase: 0.8, northOutfield: true, appearance: PARENT_PALETTES[2] },
      { x: 1269, y: 151, facing: -1, ignoringGame: true, chatPhase: 2.5, northOutfield: true, appearance: PARENT_PALETTES[3] },
      // Parent near bench_t3 watching the field
      { x: 1388, y: 149, facing: -1, ignoringGame: false, chatPhase: 0, northOutfield: true, appearance: PARENT_PALETTES[4] },
      // Parents by the upper-left benches (bench_ul1 / bench_ul2, inside the fence near the basketball court)
      { x: 504, y: 174, facing: 1, ignoringGame: true, chatPhase: 0.6, northOutfield: false, appearance: PARENT_PALETTES[1] },
      { x: 624, y: 166, facing: -1, ignoringGame: false, chatPhase: 2.2, northOutfield: false, appearance: PARENT_PALETTES[3] }
    ];

    // Parked strollers beside the parent hangout benches
    this.strollers = [
      { x: 984, y: 152, facing: 1, canopyColor: '#1e3a8a', accentColor: '#93c5fd' },
      { x: 540, y: 174, facing: -1, canopyColor: '#0f766e', accentColor: '#99f6e4' }
    ];

    const activeToddlers = loadActiveRoster().toddlers || TODDLER_SIBLINGS;
    const toddlerSpots = [
      { homeX: 882, homeY: 156, facing: 1, wanderPhase: 0 },
      { homeX: 1178, homeY: 156, facing: -1, wanderPhase: 2.1 },
      { homeX: 1332, homeY: 156, facing: 1, wanderPhase: 4.0 },
      { homeX: 1015, homeY: 158, facing: -1, wanderPhase: 5.3 },
      { homeX: 1295, homeY: 156, facing: -1, wanderPhase: 3.2 }
    ];

    this.toddlers = activeToddlers.map((t, idx) => {
      const spot = toddlerSpots[idx % toddlerSpots.length];
      const isSammy = t.id === 'toddler_sammy' || t.name === 'Sammy';
      const isMikey = t.id === 'toddler_mikey' || t.name === 'Mikey';
      const rideMode = isMikey ? (Math.random() < 0.55 ? 'scooter' : 'bike') : null;
      const startWp = isMikey ? 1 : 0;
      const startX = isMikey ? BLUE_TRACK_WAYPOINTS[startWp].x : spot.homeX;
      const startY = isMikey ? BLUE_TRACK_WAYPOINTS[startWp].y : spot.homeY;
      return {
        id: t.id || `toddler_${idx + 1}`,
        name: t.name || 'Toddler',
        relation: t.relation || 'brother',
        homeX: spot.homeX,
        homeY: spot.homeY,
        x: startX,
        y: startY,
        facing: isMikey ? 1 : spot.facing,
        wanderPhase: spot.wanderPhase,
        isChickenBocker: isSammy,
        bockTargetIdx: 0,
        bockTimer: 1.8,
        bockText: null,
        isRunning: false,
        isTrackCruiser: isMikey,
        rideMode,
        wpIndex: startWp,
        speed: rideMode === 'bike' ? 112 : 94,
        lapsCompleted: 0,
        swapAfterLaps: 2 + Math.floor(Math.random() * 2),
        appearance: t.appearance || TODDLER_PALETTES[idx % TODDLER_PALETTES.length]
      };
    });
  }

  _initBasketballPlayers() {
    const upper = BASKETBALL_HOOPS[0];
    const lower = BASKETBALL_HOOPS[1];
    this.bballGames = [
      {
        hoop: upper,
        ball: { x: 465, y: 345, z: 12, shooting: false, t: 0, startX: 465, startY: 345 },
        players: [
          {
            x: 465, y: 345, homeX: 465, homeY: 345, facing: -1, phase: 0,
            appearance: { skin: '#6b3e26', hairStyle: 'short', hairColor: '#141210', topStyle: 'jersey', topColor: '#f59e0b', topAccent: '#78350f', bottomStyle: 'shorts', bottomColor: '#1e293b', shoeColor: '#f59e0b' }
          },
          {
            x: 424, y: 318, homeX: 424, homeY: 318, facing: 1, phase: 1.7,
            appearance: { skin: '#eac09e', hairStyle: 'buzz', hairColor: '#292524', topStyle: 'jersey', topColor: '#10b981', topAccent: '#ffffff', bottomStyle: 'shorts', bottomColor: '#064e3b', shoeColor: '#10b981' }
          }
        ]
      },
      {
        hoop: lower,
        ball: { x: 385, y: 702, z: 12, shooting: false, t: 1.5, startX: 385, startY: 702 },
        players: [
          {
            x: 385, y: 702, homeX: 385, homeY: 702, facing: -1, phase: 0.9,
            appearance: { skin: '#c48c64', hairStyle: 'curls', hairColor: '#1c1917', topStyle: 'tee', topColor: '#ef4444', bottomStyle: 'shorts', bottomColor: '#18181b', shoeColor: '#ffffff' }
          }
        ]
      }
    ];
  }

  _initTrackRiders() {
    // Kids scooting or biking laps around the blue running track!
    // When Mikey is already cruising the track, keep one other kid on the far side so Mikey stands out.
    const mikey = this.toddlers?.find((t) => t.isTrackCruiser);
    if (mikey) {
      const otherMode = mikey.rideMode === 'scooter' ? 'bike' : 'scooter';
      this.trackRiders = [
        {
          mode: otherMode,
          wpIndex: 7,
          x: BLUE_TRACK_WAYPOINTS[7].x,
          y: BLUE_TRACK_WAYPOINTS[7].y,
          speed: otherMode === 'bike' ? 118 : 92,
          facing: -1,
          active: true,
          appearance: { skin: '#8d5838', hairStyle: 'curls', hairColor: '#18181b', hat: 'capForward', hatColor: '#ef4444', topStyle: 'striped', topColor: '#3b82f6', topAccent: '#dbeafe', bottomStyle: 'shorts', bottomColor: '#334155', shoeColor: '#ef4444' }
        }
      ];
      return;
    }

    this.trackRiders = [
      {
        mode: 'scooter',
        wpIndex: 1,
        x: BLUE_TRACK_WAYPOINTS[1].x,
        y: BLUE_TRACK_WAYPOINTS[1].y,
        speed: 92,
        facing: 1,
        active: true,
        appearance: { skin: '#f3cfb3', hairStyle: 'ponytail', hairColor: '#78350f', hat: 'capForward', hatColor: '#06b6d4', topStyle: 'tee', topColor: '#06b6d4', bottomStyle: 'shorts', bottomColor: '#1e293b', shoeColor: '#0891b2' }
      },
      {
        mode: 'bike',
        wpIndex: 7,
        x: BLUE_TRACK_WAYPOINTS[7].x,
        y: BLUE_TRACK_WAYPOINTS[7].y,
        speed: 118,
        facing: -1,
        active: true,
        appearance: { skin: '#8d5838', hairStyle: 'curls', hairColor: '#18181b', hat: 'capForward', hatColor: '#ef4444', topStyle: 'striped', topColor: '#3b82f6', topAccent: '#dbeafe', bottomStyle: 'shorts', bottomColor: '#334155', shoeColor: '#ef4444' }
      }
    ];
  }

  _initOutfieldParkKids() {
    // Known playground kids who hang out in the outfield (skating / hopscotch)
    const rosterKids = loadActiveRoster().kids || [];
    const maiaKid = rosterKids.find((k) => k.id === 'maia');
    const maiaAppearance = maiaKid?.appearance || {
      skin: '#f5d5be',
      hairStyle: 'longWavy',
      hairColor: '#9c6b3b',
      hat: 'none',
      hatColor: '#0284c7',
      glasses: 'none',
      topStyle: 'jersey',
      topColor: '#0284c7',
      topAccent: '#ffffff',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#0369a1',
      build: 'slim',
      headShape: 'heart',
      expression: 'grin',
      jerseyNum: '9',
      braces: true
    };

    const tayStartMode = Math.random() < 0.55 ? 'hopscotch' : 'rollerSkate';
    const taySkateLoop = [
      { x: 742, y: 315 },
      { x: 865, y: 278 },
      { x: 938, y: 365 },
      { x: 830, y: 472 },
      { x: 722, y: 432 }
    ];
    const maiaSkateLoop = [
      { x: 882, y: 254 },
      { x: 1058, y: 248 },
      { x: 1090, y: 332 },
      { x: 928, y: 356 },
      { x: 842, y: 298 }
    ];

    this.outfieldParkKids = [
      {
        id: 'tay_r',
        name: 'Tay R',
        neverPlaysKickball: true,
        mode: tayStartMode, // 'hopscotch' | 'rollerSkate'
        modeTimer: 16 + Math.random() * 10,
        returningToHopscotch: false,
        hopDir: -1,
        chalkTimer: 1.4,
        skateLoop: taySkateLoop,
        wpIndex: 0,
        x: tayStartMode === 'hopscotch' ? 690 : taySkateLoop[0].x,
        y: tayStartMode === 'hopscotch' ? 622 : taySkateLoop[0].y,
        speed: 78,
        facing: 1,
        scale: 0.84,
        active: true,
        appearance: {
          skin: '#f3cfb3',
          hairStyle: 'ponytail',
          hairColor: '#3b281c',
          hat: 'none',
          hatColor: '#f472b6',
          glasses: 'none',
          topStyle: 'tee',
          topColor: '#f472b6',
          topAccent: '#fce7f3',
          bottomStyle: 'shorts',
          bottomColor: '#334155',
          socksColor: '#ffffff',
          shoeColor: '#ec4899',
          build: 'compact',
          heightScale: 0.84,
          headShape: 'heart',
          expression: 'cheerful',
          prop: 'scrunchies'
        }
      },
      {
        id: 'maia',
        name: 'Maia',
        neverPlaysKickball: false,
        mode: 'hockeySkate',
        skateLoop: maiaSkateLoop,
        wpIndex: 0,
        x: maiaSkateLoop[0].x,
        y: maiaSkateLoop[0].y,
        speed: 96,
        facing: 1,
        scale: 0.94,
        active: Math.random() < 0.72,
        appearance: maiaAppearance
      }
    ];
  }

  _initPigeonsAndSidewalk() {
    this.pigeons = [
      { x: 1055, y: 132, z: 0, vx: 0, vy: 0, flying: false, homeX: 1055, homeY: 132 },
      { x: 1072, y: 135, z: 0, vx: 0, vy: 0, flying: false, homeX: 1072, homeY: 135 },
      { x: 1742, y: 495, z: 0, vx: 0, vy: 0, flying: false, homeX: 1742, homeY: 495 }
    ];

    this.dogWalker = {
      x: -120,
      y: 992,
      vx: 46,
      active: true,
      cooldown: 4,
      appearance: { skin: '#eac09e', hairStyle: 'short', hairColor: '#44403c', topStyle: 'hoodie', topColor: '#0284c7', bottomStyle: 'jeans', bottomColor: '#1e293b', shoeColor: '#e2e8f0' }
    };

    // Rare Easter-egg cameo: Congressman Sol Bloom strolling past the sidewalk gate!
    this.solStroller = {
      x: -140,
      y: 980,
      vx: 34,
      active: false,
      cooldown: 95 + Math.random() * 145,
      hatTipTimer: 0,
      noteTimer: 0,
      appearance: {
        skin: '#f0ccb0',
        hairStyle: 'short',
        hairColor: '#cbd5e1',
        topStyle: 'buttonShirt',
        topColor: '#292524',
        bottomStyle: 'jeans',
        bottomColor: '#1c1917',
        shoeColor: '#0c0a09'
      }
    };
    this.solNotes = [];
  }

  hitTestSolStroller(wx, wy) {
    if (!this.solStroller?.active) return false;
    const dx = wx - this.solStroller.x;
    const dy = wy - (this.solStroller.y - 44);
    return Math.hypot(dx, dy) <= 52;
  }

  isSolNearOpenGate() {
    if (!this.solStroller?.active) return false;
    return Math.abs(this.solStroller.x - GATE_ENTRY_SPOT.x) <= 260;
  }

  tipSolHat() {
    if (!this.solStroller?.active) return;
    this.solStroller.hatTipTimer = 1.65;
    const glyphs = ['♪', '♫', '♬'];
    for (let i = 0; i < 6; i++) {
      this.solNotes.push({
        x: this.solStroller.x + (Math.random() - 0.5) * 32,
        y: this.solStroller.y - 92 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 28,
        vy: -30 - Math.random() * 24,
        glyph: glyphs[i % glyphs.length],
        life: 1.3 + Math.random() * 0.5,
        maxLife: 1.8
      });
    }
  }

  /**
   * Show a parent at the bottom-left open sidewalk gate calling a kid home at dusk!
   */
  showParentAtGateCalling(kidName) {
    this.gateParentCaller = {
      x: GATE_ENTRY_SPOT.x - 18,
      y: GATE_ENTRY_SPOT.y + 8,
      appearance: PARENT_PALETTES[Math.floor(Math.random() * PARENT_PALETTES.length)],
      kidName,
      timer: 4.5
    };
  }

  /**
   * Maybe trigger a pre-pitch Toddler Outfield Wander event (max 2x per game!).
   */
  maybeStartToddlerWander(fielders = []) {
    if (this.activeToddlerWander || this.toddlerEventCount >= 2) return false;
    if (Math.random() > 0.085) return false;

    this.toddlerEventCount += 1;
    const mikey = this.toddlers.find((t) => t.isTrackCruiser);
    const toddler = (mikey && Math.random() < 0.45)
      ? mikey
      : this.toddlers[Math.floor(Math.random() * this.toddlers.length)];

    // Prefer the toddler's own older sibling on the field, then any older sibling, otherwise nearest outfield kid!
    const SIBLING_MAP = {
      toddler_mikey: ['matt_n', 'elle'],
      toddler_lina: ['jonny_dave'],
      toddler_davy: ['ali'],
      toddler_sammy: ['john_o'],
      toddler_celia: ['charles', 'maia']
    };
    const siblingIds = SIBLING_MAP[toddler.id] || [];
    let chaser = fielders.find((f) => !f.isCoach && siblingIds.includes(f.kid?.id) && f.role !== 'C' && f.role !== 'P');
    if (!chaser) {
      chaser = fielders.find((f) => !f.isCoach && f.kid?.hasToddlerSibling && f.role !== 'C' && f.role !== 'P');
    }
    if (!chaser) {
      chaser = fielders.find((f) => !f.isCoach && (f.role.includes('LF') || f.role.includes('CF')))
        || fielders.find((f) => !f.isCoach && f.role !== 'C' && f.role !== 'P')
        || fielders[fielders.length - 1];
    }

    const returnPos = toddler.isTrackCruiser
      ? { x: BLUE_TRACK_WAYPOINTS[toddler.wpIndex].x, y: BLUE_TRACK_WAYPOINTS[toddler.wpIndex].y }
      : { x: toddler.homeX, y: toddler.homeY };

    this.activeToddlerWander = {
      toddler,
      chaser,
      chaserSavedPos: chaser ? { x: chaser.x, y: chaser.y } : null,
      returnPos,
      phase: 'wandering',
      coachCalledOut: false,
      // Crosses the blue running track and toddles (or scoots/bikes!) well onto the green outfield turf!
      targetX: 960 + Math.random() * 170,
      targetY: 340 + Math.random() * 150,
      timer: 0
    };
    return true;
  }

  update(dt, { isGettingDark = false, isNight = false, ball = null, paused = false, congressmanMode = false, activeKidIds = null } = {}) {
    this.time += dt;
    if (!paused && this.interferenceCooldown > 0) this.interferenceCooldown -= dt;

    const events = [];

    // Gate parent timer (freeze while match is paused)
    if (!paused && this.gateParentCaller) {
      this.gateParentCaller.timer -= dt;
      if (this.gateParentCaller.timer <= 0) this.gateParentCaller = null;
    }

    // 1. Update Toddler Outfield Wander sequence if active (freeze active wander during water break pause so chaser fielder doesn't conflict)
    if (this.activeToddlerWander) {
      if (!paused) {
        const tw = this.activeToddlerWander;
        const tod = tw.toddler;
        tw.timer += dt;

        if (tw.phase === 'wandering') {
          // Toddler enthusiastically trots (or scoots/bikes!) across the blue track and onto the outfield grass!
          const wanderSpeed = tod.isTrackCruiser ? 152 : 132;
          const arrived = moveToward(tod, tw.targetX, tw.targetY, wanderSpeed * dt);
          const onOutfieldTurf = tod.x >= 885 && tod.x <= 1685 && tod.y >= 225 && tod.y <= 780;
          // Only blow the whistle & yell AFTER the toddler actually enters the outfield turf!
          if (onOutfieldTurf && !tw.coachCalledOut) {
            tw.coachCalledOut = true;
            events.push({ type: 'toddlerEnteredField', toddler: tod, chaser: tw.chaser });
          }
          // Once the toddler is onto the outfield turf, sibling starts chasing them down!
          if (onOutfieldTurf && tw.chaser) {
            const caughtUp = moveToward(tw.chaser, tod.x + 16, tod.y + 4, 175 * dt);
            if (caughtUp) {
              tw.phase = 'returning';
            }
          }
          if (arrived || tw.timer > 4.2) {
            if (!tw.coachCalledOut) {
              tw.coachCalledOut = true;
              events.push({ type: 'toddlerEnteredField', toddler: tod, chaser: tw.chaser });
            }
            tw.phase = 'retrieving';
          }
        } else if (tw.phase === 'retrieving') {
          if (tw.chaser) {
            const gotThere = moveToward(tw.chaser, tod.x + 14, tod.y + 4, 210 * dt);
            if (gotThere) {
              tw.phase = 'returning';
            }
          } else {
            tw.phase = 'returning';
          }
        } else if (tw.phase === 'returning') {
          const destX = tw.returnPos ? tw.returnPos.x : tod.homeX;
          const destY = tw.returnPos ? tw.returnPos.y : tod.homeY;
          const todBack = moveToward(tod, destX, destY, 165 * dt);
          let chaserBack = true;
          if (tw.chaser && tw.chaserSavedPos) {
            chaserBack = moveToward(tw.chaser, tw.chaserSavedPos.x, tw.chaserSavedPos.y, 225 * dt);
          }
          if (todBack && chaserBack) {
            this.activeToddlerWander = null;
            events.push({ type: 'toddlerCleared' });
          }
        }
      }
    }

    // Update toddlers not currently in an outfield wander (Mikey cruising the blue track on scooter/bike, Sammy chicken-bocking, others near parents)
    for (const tod of this.toddlers) {
      if (this.activeToddlerWander && this.activeToddlerWander.toddler === tod) continue;
      if (tod.isTrackCruiser) {
        if (!paused) {
          const wp = BLUE_TRACK_WAYPOINTS[tod.wpIndex];
          const dx = wp.x - tod.x;
          if (Math.abs(dx) > 2) tod.facing = dx >= 0 ? 1 : -1;
          if (moveToward(tod, wp.x, wp.y, tod.speed * dt)) {
            tod.wpIndex = (tod.wpIndex + 1) % BLUE_TRACK_WAYPOINTS.length;
            if (tod.wpIndex === 0) {
              tod.lapsCompleted += 1;
              if (tod.lapsCompleted >= tod.swapAfterLaps) {
                tod.rideMode = tod.rideMode === 'scooter' ? 'bike' : 'scooter';
                tod.speed = tod.rideMode === 'bike' ? 112 : 94;
                tod.lapsCompleted = 0;
                tod.swapAfterLaps = 2 + Math.floor(Math.random() * 2);
              }
            }
          }
        }
      } else if (!this.activeToddlerWander) {
        const bockTargets = this.parents.filter((p) => p.northOutfield);
        const sammyParents = bockTargets.length > 0 ? bockTargets : this.parents;
        if (tod.isChickenBocker && sammyParents.length > 0) {
          const targetParent = sammyParents[tod.bockTargetIdx % sammyParents.length];
          const standX = targetParent.x + (targetParent.x > 1150 ? -26 : 26);
          const standY = targetParent.y + 8;
          const arrived = moveToward(tod, standX, standY, 96 * dt);
          tod.isRunning = !arrived;
          if (arrived) {
            tod.facing = targetParent.x >= tod.x ? 1 : -1;
            if (!tod.bockText) {
              tod.bockText = Math.random() < 0.45 ? 'BOCK! BOCK!' : 'BOCK!';
              tod.bockTimer = 2.0 + Math.random() * 1.1;
            } else {
              tod.bockTimer -= dt;
              if (tod.bockTimer <= 0) {
                tod.bockText = null;
                if (sammyParents.length > 1) {
                  tod.bockTargetIdx = (tod.bockTargetIdx + 1 + Math.floor(Math.random() * (sammyParents.length - 1))) % sammyParents.length;
                }
              }
            }
          } else {
            tod.bockText = null;
          }
        } else {
          tod.x = tod.homeX + Math.sin(this.time * 1.4 + tod.wanderPhase) * 14;
          tod.facing = Math.cos(this.time * 1.4 + tod.wanderPhase) >= 0 ? 1 : -1;
        }
      }
    }

    // 2. Update Blue-Track scooters & bikers (fewer once night falls)
    for (const rider of this.trackRiders) {
      rider.active = !isNight || rider.mode === 'scooter';
      if (!rider.active) continue;

      const wp = BLUE_TRACK_WAYPOINTS[rider.wpIndex];
      const dx = wp.x - rider.x;
      const dy = wp.y - rider.y;
      if (Math.abs(dx) > 2) rider.facing = dx >= 0 ? 1 : -1;
      if (moveToward(rider, wp.x, wp.y, rider.speed * dt)) {
        rider.wpIndex = (rider.wpIndex + 1) % BLUE_TRACK_WAYPOINTS.length;
      }
    }

    // 3. Update Pickup Basketball games on the left half-courts
    for (const game of this.bballGames) {
      if (isNight) continue; // Pickup bball wraps up when streetlights turn on
      game.ball.t += dt;
      for (let i = 0; i < game.players.length; i++) {
        const p = game.players[i];
        const tx = p.homeX + Math.sin(this.time * 1.7 + p.phase) * 28;
        const ty = p.homeY + Math.cos(this.time * 1.3 + p.phase) * 22;
        p.facing = game.hoop.rimX < p.x ? -1 : 1;
        moveToward(p, tx, ty, 65 * dt);
      }
      const shooter = game.players[0];
      const cycle = game.ball.t % 4.6;
      if (cycle < 2.8) {
        // Dribbling!
        game.ball.shooting = false;
        game.ball.x = shooter.x - 8;
        game.ball.y = shooter.y + 2;
        game.ball.z = Math.abs(Math.sin(this.time * 9.5)) * 15;
      } else if (cycle < 3.9) {
        // Jump shot arc cleanly from release point right into the rim!
        if (!game.ball.shooting) {
          game.ball.shooting = true;
          game.ball.startX = shooter.x - 6;
          game.ball.startY = shooter.y;
        }
        const u = (cycle - 2.8) / 1.1;
        game.ball.x = game.ball.startX + (game.hoop.rimX - game.ball.startX) * u;
        game.ball.y = game.ball.startY + (game.hoop.rimY - game.ball.startY) * u;
        game.ball.z = 22 + (game.hoop.rimZ - 22) * u + Math.sin(u * Math.PI) * 44;
      } else {
        // Swish straight down through the net, then bounce back toward the shooter!
        game.ball.shooting = false;
        const u = (cycle - 3.9) / 0.7;
        if (u < 0.35) {
          const drop = u / 0.35;
          game.ball.x = game.hoop.rimX;
          game.ball.y = game.hoop.rimY;
          game.ball.z = Math.max(4, game.hoop.rimZ * (1 - drop * 0.88));
        } else {
          const reb = (u - 0.35) / 0.65;
          game.ball.x = game.hoop.rimX + (shooter.x - 8 - game.hoop.rimX) * reb;
          game.ball.y = game.hoop.rimY + (shooter.y + 2 - game.hoop.rimY) * reb;
          game.ball.z = Math.max(4, Math.sin(reb * Math.PI) * 26);
        }
      }
    }

    // 3b. Update Outfield Park Kids (Tay R hopscotch/roller skating & Maia hockey skating when not in the kickball lineup)
    for (const pk of this.outfieldParkKids || []) {
      const playingKickball = !pk.neverPlaysKickball && activeKidIds && activeKidIds.has(pk.id);
      pk.visible = pk.active && !isNight && !playingKickball;
      if (!pk.visible) continue;

      if (pk.id === 'tay_r') {
        if (!pk.returningToHopscotch) {
          pk.modeTimer -= dt;
          if (pk.modeTimer <= 0) {
            if (pk.mode === 'hopscotch') {
              pk.mode = 'rollerSkate';
              pk.modeTimer = 18 + Math.random() * 10;
            } else {
              // Skate smoothly back to the bottom ("1") of the lower hopscotch court before hopping
              pk.returningToHopscotch = true;
            }
          }
        }
        if (pk.mode === 'hopscotch') {
          // Hop along the perspective-slanted centerline of the lower hopscotch court:
          // start at bottom square "1" (690, 622) -> top semicircle "8" (706, 501), then turn around
          const targetX = pk.hopDir > 0 ? 690 : 706;
          const targetY = pk.hopDir > 0 ? 622 : 501;
          const arrived = moveToward(pk, targetX, targetY, 34 * dt);
          pk.facing = pk.hopDir > 0 ? -1 : 1;
          pk.chalkTimer -= dt;
          if (pk.chalkTimer <= 0) {
            pk.chalkTimer = 1.6 + Math.random() * 1.1;
            this.spawnChalkPuff(pk.x, pk.y, ['#60a5fa', '#f87171', '#facc15', '#c084fc']);
          }
          if (arrived) pk.hopDir *= -1;
        } else if (pk.returningToHopscotch) {
          const entryX = 690;
          const entryY = 622;
          const dx = entryX - pk.x;
          if (Math.abs(dx) > 4) pk.facing = dx >= 0 ? 1 : -1;
          if (moveToward(pk, entryX, entryY, pk.speed * dt)) {
            pk.returningToHopscotch = false;
            pk.mode = 'hopscotch';
            pk.hopDir = -1;
            pk.modeTimer = 18 + Math.random() * 10;
          }
        } else {
          const wp = pk.skateLoop[pk.wpIndex];
          const dx = wp.x - pk.x;
          if (Math.abs(dx) > 4) pk.facing = dx >= 0 ? 1 : -1;
          if (moveToward(pk, wp.x, wp.y, pk.speed * dt)) {
            pk.wpIndex = (pk.wpIndex + 1) % pk.skateLoop.length;
          }
        }
      } else {
        // Maia skating around the outfield with her hockey stick
        const wp = pk.skateLoop[pk.wpIndex];
        const dx = wp.x - pk.x;
        if (Math.abs(dx) > 4) pk.facing = dx >= 0 ? 1 : -1;
        if (moveToward(pk, wp.x, wp.y, pk.speed * dt)) {
          pk.wpIndex = (pk.wpIndex + 1) % pk.skateLoop.length;
        }
      }
    }

    // 4. Live Ball Interference Check (Mikey cruising the track, other track riders, outfield skaters & Basketball players)
    if (ball && ball.mode === 'inPlay' && ball.z < 36 && this.interferenceCooldown <= 0) {
      const bystanders = [];
      for (const tod of this.toddlers) {
        if (tod.isTrackCruiser && (!this.activeToddlerWander || this.activeToddlerWander.toddler !== tod)) {
          bystanders.push({
            x: tod.x,
            y: tod.y,
            label: tod.rideMode === 'bike' ? 'bike' : 'scooter',
            name: tod.name,
            hitRadius: 26,
            triggerChance: 0.72
          });
        }
      }
      for (const r of this.trackRiders) {
        if (r.active) {
          bystanders.push({
            x: r.x,
            y: r.y,
            label: r.mode === 'bike' ? 'bike' : 'scooter',
            hitRadius: 19,
            triggerChance: 0.30
          });
        }
      }
      for (const pk of this.outfieldParkKids || []) {
        if (pk.visible && pk.mode !== 'hopscotch') {
          bystanders.push({
            x: pk.x,
            y: pk.y,
            label: pk.mode === 'hockeySkate' ? 'hockey' : 'roller skates',
            name: pk.name,
            hitRadius: 19,
            triggerChance: 0.28
          });
        }
      }
      if (!isNight) {
        for (const g of this.bballGames) {
          for (const p of g.players) {
            bystanders.push({
              x: p.x,
              y: p.y,
              label: 'basketball',
              hitRadius: 19,
              triggerChance: 0.30
            });
          }
        }
      }

      for (const b of bystanders) {
        if (Math.hypot(ball.x - b.x, ball.y - b.y) < (b.hitRadius || 19)) {
          this.interferenceCooldown = 5.0;
          // Mikey on the track is much more likely to cause interference when a live ball crosses his path!
          if (Math.random() < (b.triggerChance || 0.35)) {
            if (Math.random() < 0.65) {
              // Hilarious live ricochet!
              const angle = Math.random() * Math.PI * 2;
              const spd = Math.max(140, Math.hypot(ball.vx, ball.vy) * 0.75);
              ball.vx = Math.cos(angle) * spd;
              ball.vy = Math.sin(angle) * spd;
              ball.vz = Math.max(ball.vz, 75);
              events.push({ type: 'liveRicochet', source: b.label, name: b.name || null, x: ball.x, y: ball.y });
            } else {
              // Coach blows whistle for dead-ball playground interference!
              events.push({ type: 'deadBallInterference', source: b.label, name: b.name || null, x: ball.x, y: ball.y });
            }
          }
          break;
        }
      }
    }

    // 5. Pigeons scatter when ball flies or clangs near them
    for (const pig of this.pigeons) {
      if (!pig.flying && ball && (ball.mode === 'inPlay' || ball.mode === 'throw')) {
        if (Math.hypot(ball.x - pig.x, ball.y - pig.y) < 95) {
          pig.flying = true;
          pig.vx = (pig.x - ball.x) * 1.4 + (Math.random() - 0.5) * 80;
          pig.vy = -95 - Math.random() * 50;
        }
      }
      if (pig.flying) {
        pig.x += pig.vx * dt;
        pig.y += pig.vy * dt;
        pig.z += 75 * dt;
        if (pig.z > 220) {
          // Return after a bit
          pig.flying = false;
          pig.x = pig.homeX;
          pig.y = pig.homeY;
          pig.z = 0;
        }
      }
    }

    // 6. Sidewalk dog-walker strolling past bottom fence
    if (this.dogWalker.active) {
      this.dogWalker.x += this.dogWalker.vx * dt;
      if (this.dogWalker.x > 2060 || this.dogWalker.x < -160) {
        this.dogWalker.active = false;
        this.dogWalker.cooldown = 10 + Math.random() * 14;
      }
    } else {
      this.dogWalker.cooldown -= dt;
      if (this.dogWalker.cooldown <= 0) {
        this.dogWalker.active = true;
        const goRight = Math.random() < 0.5;
        this.dogWalker.x = goRight ? -120 : 2040;
        this.dogWalker.vx = goRight ? 44 : -44;
      }
    }

    // 6b. Sol Bloom Sidewalk Cameo (dapper 1940s Congressman strolling past the gate!)
    const sol = this.solStroller;
    if (sol) {
      if (sol.hatTipTimer > 0) sol.hatTipTimer = Math.max(0, sol.hatTipTimer - dt);
      if (sol.active) {
        sol.x += sol.vx * dt;
        sol.noteTimer -= dt;
        if (sol.noteTimer <= 0) {
          sol.noteTimer = 1.15 + Math.random() * 0.7;
          this.solNotes.push({
            x: sol.x + (Math.random() - 0.5) * 16,
            y: sol.y - 90,
            vx: -sol.vx * 0.25 + (Math.random() - 0.5) * 10,
            vy: -18 - Math.random() * 12,
            glyph: Math.random() < 0.5 ? '♪' : '♫',
            life: 1.5,
            maxLife: 1.5
          });
        }
        if (sol.x > 2060 || sol.x < -160) {
          sol.active = false;
          sol.cooldown = congressmanMode
            ? (45 + Math.random() * 45)
            : (180 + Math.random() * 160);
        }
      } else {
        sol.cooldown -= dt * (congressmanMode ? 1.8 : 1.0);
        if (sol.cooldown <= 0) {
          // Even when the timer expires in normal play, only a ~40% chance he strolls by (otherwise defer)
          if (congressmanMode || Math.random() < 0.40) {
            sol.active = true;
            const goRight = Math.random() < 0.55;
            sol.x = goRight ? -110 : 2030;
            sol.vx = goRight ? 34 : -34;
            sol.hatTipTimer = 0;
            sol.noteTimer = 0.5;
          } else {
            sol.cooldown = 75 + Math.random() * 95;
          }
        }
      }
    }

    for (let i = this.solNotes.length - 1; i >= 0; i--) {
      const n = this.solNotes[i];
      n.life -= dt;
      if (n.life <= 0) {
        this.solNotes.splice(i, 1);
        continue;
      }
      n.x += n.vx * dt;
      n.y += n.vy * dt;
    }

    // 7. Update particles (chalk puffs, leaves, sparkles)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z = Math.max(0, (pt.z || 0) + (pt.vz || 0) * dt);
      if (pt.vz !== undefined) pt.vz -= 120 * dt;
    }

    return events;
  }

  spawnChalkPuff(x, y, colors = ['#facc15', '#60a5fa', '#f472b6']) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 48;
      this.particles.push({
        kind: 'chalk',
        x,
        y,
        z: 3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.6,
        vz: 22 + Math.random() * 30,
        r: 2.5 + Math.random() * 3.2,
        color: colors[i % colors.length],
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85
      });
    }
  }

  spawnLeafBurst(x, y, z = 120) {
    const greens = ['#4ade80', '#22c55e', '#86efac', '#16a34a'];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 24 + Math.random() * 65;
      this.particles.push({
        kind: 'leaf',
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: -10 + Math.random() * 40,
        r: 3.4,
        color: greens[i % greens.length],
        life: 0.9 + Math.random() * 0.4,
        maxLife: 1.3
      });
    }
  }

  spawnSwishSparkles(x, y, z = 94) {
    const cols = ['#fde047', '#ffffff', '#38bdf8', '#fb7185'];
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 110;
      this.particles.push({
        kind: 'spark',
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 30 + Math.random() * 90,
        r: 3.2,
        color: cols[i % cols.length],
        life: 0.85 + Math.random() * 0.4,
        maxLife: 1.25
      });
    }
  }

  /**
   * Collect renderables sorted into the world Y-depth queue so sprites layer naturally!
   */
  collectRenderables(list, shadowStretch, shadowAngle, isNight) {
    // Outfield parents
    for (const p of this.parents) {
      if (isNight && p.ignoringGame && p.x > 1300) continue;
      list.push({
        y: p.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: p.x,
            y: p.y,
            kind: 'parent',
            appearance: p.appearance,
            facing: p.facing,
            anim: 'idle',
            animTime: this.time + p.chatPhase,
            shadowStretch,
            shadowAngle
          });
          // Occasional tiny chat bubble over parents engrossed in conversation ignoring the game
          if (p.ignoringGame && Math.sin(this.time * 1.4 + p.chatPhase) > 0.58) {
            drawTinyChatBubble(ctx, p.x, p.y - 58);
          }
        }
      });
    }

    // Parked strollers near the parent benches
    for (const st of this.strollers) {
      list.push({
        y: st.y,
        draw: (ctx) => drawStroller(ctx, { ...st, shadowStretch, shadowAngle })
      });
    }

    // Parent at bottom-left gate calling a kid home for dinner!
    if (this.gateParentCaller) {
      const gp = this.gateParentCaller;
      list.push({
        y: gp.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: gp.x,
            y: gp.y,
            kind: 'parent',
            appearance: gp.appearance,
            facing: 1,
            anim: 'callOut',
            animTime: this.time,
            shadowStretch,
            shadowAngle,
            label: `${gp.kidName.toUpperCase()}, DINNER!`
          });
        }
      });
    }

    // Toddlers (including Mikey scooting/biking around the blue track!)
    for (const tod of this.toddlers) {
      const moving = (this.activeToddlerWander && this.activeToddlerWander.toddler === tod) || tod.isRunning;
      const anim = tod.isTrackCruiser ? (tod.rideMode || 'scooter') : (moving ? 'toddlerRun' : 'idle');
      list.push({
        y: tod.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: tod.x,
            y: tod.y,
            kind: 'toddler',
            appearance: tod.appearance,
            facing: tod.facing,
            anim,
            animTime: this.time,
            shadowStretch,
            shadowAngle
          });
          if (tod.bockText && !(this.activeToddlerWander && this.activeToddlerWander.toddler === tod)) {
            drawBockBubble(ctx, tod.x, tod.y - 48, tod.bockText);
          }
        }
      });
    }

    // Track scooters & bikers
    for (const r of this.trackRiders) {
      if (!r.active) continue;
      list.push({
        y: r.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: r.x,
            y: r.y,
            kind: 'kid',
            scale: 0.92,
            appearance: r.appearance,
            facing: r.facing,
            anim: r.mode,
            animTime: this.time,
            shadowStretch,
            shadowAngle
          });
        }
      });
    }

    // Outfield park kids (Tay R roller skating / hopscotch & Maia hockey skating when not in the game)
    for (const pk of this.outfieldParkKids || []) {
      if (!pk.visible) continue;
      list.push({
        y: pk.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: pk.x,
            y: pk.y,
            kind: 'kid',
            scale: pk.scale || 0.92,
            appearance: pk.appearance,
            facing: pk.facing,
            anim: pk.mode,
            animTime: this.time,
            shadowStretch,
            shadowAngle
          });
        }
      });
    }

    // Pickup basketball players & orange basketball
    if (!isNight) {
      for (const g of this.bballGames) {
        for (const p of g.players) {
          list.push({
            y: p.y,
            draw: (ctx) => {
              drawCharacter(ctx, {
                x: p.x,
                y: p.y,
                kind: 'kid',
                scale: 0.98,
                appearance: p.appearance,
                facing: p.facing,
                anim: 'run',
                animTime: this.time + p.phase,
                shadowStretch,
                shadowAngle
              });
            }
          });
        }
        list.push({
          y: g.ball.y + 1,
          draw: (ctx) => {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(g.ball.x, g.ball.y, 4.5, 2.2, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(g.ball.x, g.ball.y - g.ball.z - 4, 5.2, 0, Math.PI * 2);
            ctx.fillStyle = '#ea580c';
            ctx.fill();
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = '#1d2228';
            ctx.stroke();
            ctx.restore();
          }
        });
      }
    }

    // Sidewalk dog-walker
    if (this.dogWalker.active) {
      const dw = this.dogWalker;
      const dir = dw.vx >= 0 ? 1 : -1;
      list.push({
        y: dw.y,
        draw: (ctx) => {
          drawCharacter(ctx, {
            x: dw.x,
            y: dw.y,
            kind: 'parent',
            appearance: dw.appearance,
            facing: dir,
            anim: 'run',
            animTime: this.time * 0.65,
            shadowStretch,
            shadowAngle
          });
          // Cute little dog trotting ahead on a leash!
          const dogX = dw.x + dir * 28;
          const dogY = dw.y + 3;
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(dw.x + dir * 8, dw.y - 18);
          ctx.quadraticCurveTo((dw.x + dogX) * 0.5, dw.y - 8, dogX - dir * 3, dogY - 8);
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          // Dog body & head
          ctx.fillStyle = '#d97706';
          ctx.strokeStyle = '#1d2228';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(dogX, dogY - 6, 7.5, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(dogX + dir * 6.5, dogY - 10, 4.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // Congressman Sol Bloom Sidewalk Cameo (1940s suit, fedora, pince-nez & walking cane!)
    if (this.solStroller?.active) {
      const sol = this.solStroller;
      const dir = sol.vx >= 0 ? 1 : -1;
      const walkAnimTime = this.time * 0.45;
      list.push({
        y: sol.y,
        draw: (ctx) => {
          ctx.save();
          drawCharacter(ctx, {
            x: sol.x,
            y: sol.y,
            kind: 'parent',
            appearance: sol.appearance,
            facing: dir,
            anim: 'run',
            animTime: walkAnimTime,
            shadowStretch,
            shadowAngle
          });

          // Match KidRenderer's exact parent transform: roleScale = 1.62, bob, facing flip!
          // Parent metrics: legLen=14.2, torsoH=17.2, headR=9.8 -> hipY=-15.7, torsoTop=-31.4, headY=-39.6
          const roleScale = 1.62;
          const bob = Math.abs(Math.cos(walkAnimTime * 15)) * 2.4;
          const torsoTop = -31.4;
          const headY = -39.6;
          const headR = 9.8;

          ctx.translate(sol.x, sol.y);
          ctx.scale(roleScale, roleScale);
          ctx.translate(0, -bob);
          ctx.scale(dir, 1);

          // White dress shirt V-neck & vintage burgundy bow tie on his collar
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(-2.5, torsoTop + 0.5);
          ctx.lineTo(4.2, torsoTop + 0.5);
          ctx.lineTo(1.2, torsoTop + 7.2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#b91c1c';
          ctx.strokeStyle = '#1d2228';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(-2.2, torsoTop + 0.6);
          ctx.lineTo(1.2, torsoTop + 2.3);
          ctx.lineTo(-2.2, torsoTop + 4.0);
          ctx.closePath();
          ctx.moveTo(4.6, torsoTop + 0.6);
          ctx.lineTo(1.2, torsoTop + 2.3);
          ctx.lineTo(4.6, torsoTop + 4.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Signature pince-nez glasses over his eyes + black silk ribbon draped to lapel
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(3.2, headY - 0.5, 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(6.8, headY - 0.5, 1.9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(5.1, headY - 1.2);
          ctx.lineTo(5.4, headY - 1.2);
          ctx.stroke();

          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(1.2, headY + 0.8);
          ctx.quadraticCurveTo(-2.4, headY + 6.5, -1.2, torsoTop + 5.5);
          ctx.stroke();

          // Dapper 1940s fedora seated cleanly on top of his head (tips forward when clicked or on Gate HR!)
          const tipAmt = sol.hatTipTimer > 0 ? Math.sin(Math.min(1, sol.hatTipTimer / 1.65) * Math.PI) : 0;
          ctx.save();
          ctx.translate(tipAmt * 3.5, headY - headR + 1.8 - tipAmt * 6.5);
          ctx.rotate(tipAmt * 0.42);
          ctx.fillStyle = '#292524';
          ctx.strokeStyle = '#1d2228';
          ctx.lineWidth = 1.1;
          // Brim
          ctx.beginPath();
          ctx.ellipse(0.5, 1.6, 11.8, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Crown
          ctx.beginPath();
          ctx.roundRect(-7.2, -5.8, 14.4, 7.6, [3.5, 3.5, 1, 1]);
          ctx.fill();
          ctx.stroke();
          // Gold hatband
          ctx.fillStyle = '#eab308';
          ctx.fillRect(-7.0, -0.6, 14.0, 1.9);
          ctx.restore();

          // Swinging walking cane held in front hand down to the sidewalk
          const caneSwing = Math.sin(walkAnimTime * 15) * 3.2;
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(7.2, -18.5);
          ctx.lineTo(11.2 + caneSwing * 0.45, 0.5);
          ctx.stroke();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(6.0, -18.8, 1.9, Math.PI, 0);
          ctx.stroke();

          ctx.restore();
        }
      });
    }

    // Pigeons
    for (const pig of this.pigeons) {
      list.push({
        y: pig.y + 2,
        draw: (ctx) => {
          ctx.save();
          ctx.translate(pig.x, pig.y - pig.z);
          ctx.fillStyle = '#94a3b8';
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, 4.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (pig.flying) {
            const flap = Math.sin(this.time * 28) * 5;
            ctx.beginPath();
            ctx.moveTo(-2, 0);
            ctx.lineTo(-5, -4 + flap);
            ctx.lineTo(2, -1);
            ctx.stroke();
          }
          ctx.restore();
        }
      });
    }
  }

  drawParticles(ctx) {
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - (pt.z || 0), pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating musical notes trailing Congressman Sol Bloom
    if (this.solNotes.length > 0) {
      ctx.save();
      ctx.font = '800 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const n of this.solNotes) {
        const alpha = Math.max(0, n.life / n.maxLife);
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(41, 24, 10, 0.78)';
        ctx.strokeText(n.glyph, n.x, n.y);
        ctx.fillStyle = '#fde047';
        ctx.fillText(n.glyph, n.x, n.y);
      }
      ctx.restore();
    }
  }
}

function drawTinyChatBubble(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.roundRect(-11, -8, 22, 13, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.fillStyle = '#475569';
  for (let i = -5; i <= 5; i += 5) {
    ctx.beginPath();
    ctx.arc(i, -1.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBockBubble(ctx, x, y, text = 'BOCK!') {
  ctx.save();
  ctx.translate(x, y);
  ctx.font = '900 14px system-ui, -apple-system, sans-serif';
  const w = Math.max(58, ctx.measureText(text).width + 20);
  const h = 23;
  const topY = -h + 4;

  // Speech bubble body
  ctx.beginPath();
  ctx.roundRect(-w / 2, topY, w, h, 9);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#1d2228';
  ctx.stroke();

  // Little speech-bubble pointer tail
  ctx.beginPath();
  ctx.moveTo(-5, topY + h - 1);
  ctx.lineTo(0, topY + h + 6);
  ctx.lineTo(5, topY + h - 1);
  ctx.closePath();
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5, topY + h);
  ctx.lineTo(0, topY + h + 6);
  ctx.lineTo(5, topY + h);
  ctx.strokeStyle = '#1d2228';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bold comic text
  ctx.fillStyle = '#b91c1c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, topY + h / 2 + 0.5);
  ctx.restore();
}

function drawStroller(ctx, { x, y, facing = 1, canopyColor = '#1e3a8a', accentColor = '#93c5fd', shadowStretch = 1 }) {
  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(2, 1, 17 * Math.min(1.3, 0.85 + shadowStretch * 0.2), 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fill();

  ctx.scale(facing, 1);

  // Under-seat storage basket
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.lineTo(10, -7);
  ctx.lineTo(8, -2.5);
  ctx.lineTo(-8, -2.5);
  ctx.closePath();
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = '#1d2228';
  ctx.stroke();

  // Metallic tubular chassis & push handlebar
  ctx.beginPath();
  ctx.moveTo(-11, -5.5);
  ctx.lineTo(11, -4.5);
  ctx.moveTo(-11, -5.5);
  ctx.lineTo(-14, -24);
  ctx.lineTo(-18.5, -26.5);
  ctx.moveTo(10, -4.5);
  ctx.lineTo(6, -15);
  ctx.lineTo(-12, -16);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#1d2228';
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Dark handlebar foam grip
  ctx.beginPath();
  ctx.moveTo(-15.5, -24.8);
  ctx.lineTo(-19, -26.8);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Tiny iced coffee cup clipped to handlebar
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#1d2228';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-16.5, -23.5, 4.2, 5.5, 1);
  ctx.fill();
  ctx.stroke();

  // Seat shell & footrest
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.lineTo(4, -17);
  ctx.lineTo(11, -11);
  ctx.lineTo(7, -8.5);
  ctx.lineTo(-10, -10.5);
  ctx.closePath();
  ctx.fillStyle = '#475569';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#1d2228';
  ctx.stroke();

  // Curved sun canopy
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.quadraticCurveTo(-11, -32, 3, -29);
  ctx.quadraticCurveTo(9, -27, 10, -20);
  ctx.lineTo(-11, -17.5);
  ctx.closePath();
  ctx.fillStyle = canopyColor;
  ctx.fill();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = '#1d2228';
  ctx.stroke();

  // Canopy trim accent stripe
  ctx.beginPath();
  ctx.moveTo(-3, -29.2);
  ctx.quadraticCurveTo(5, -27.8, 9.2, -21);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Wheels (larger rear wheel, smaller front swivel wheel)
  const wheels = [
    { wx: -10.5, wy: -4.2, r: 5.0 },
    { wx: 10.5, wy: -3.5, r: 4.0 }
  ];
  for (const w of wheels) {
    ctx.beginPath();
    ctx.arc(w.wx, w.wy, w.r, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(w.wx, w.wy, w.r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
  }

  ctx.restore();
}

function moveToward(obj, tx, ty, maxStep) {
  const dx = tx - obj.x;
  const dy = ty - obj.y;
  const d = Math.hypot(dx, dy);
  if (d <= maxStep) {
    obj.x = tx;
    obj.y = ty;
    return true;
  }
  obj.x += (dx / d) * maxStep;
  obj.y += (dy / d) * maxStep;
  if (Math.abs(dx) > 0.5) obj.facing = dx >= 0 ? 1 : -1;
  return false;
}
