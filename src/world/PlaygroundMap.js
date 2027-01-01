/**
 * Sol Bloom Kickball — Calibrated Field & Obstacle Geometry
 *
 * All coordinates are in 1920 × 1080 logical canvas space (exact 1 / 1.4 scale of the
 * 2688 × 1512 reference artwork `sol bloom playround.jpeg`).
 */

export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;

export const BASES = {
  home: { x: 1648, y: 764 },
  first: { x: 1595, y: 545 },
  second: { x: 1296, y: 544 },
  third: { x: 1318, y: 763 }
};

export const MOUND = { x: 1463, y: 640 };
export const CATCHER_SPOT = { x: 1690, y: 793 };
export const BATTER_APPROACH = { x: 1666, y: 777 };
export const COACH_UMPIRE_SPOT = { x: 1720, y: 742 };
export const GATE_ENTRY_SPOT = { x: 646, y: 955 };
export const GATE_INSIDE_SPOT = { x: 648, y: 880 };

// Minimum kick distance from Home Plate ("No cheap bunts" — halfway to pitcher's mound)
export const MIN_KICK_BUNT_RADIUS = 112;

// Foul-line direction vectors from Home Plate
const V_FIRST = {
  x: BASES.first.x - BASES.home.x, // -53
  y: BASES.first.y - BASES.home.y  // -219
};
const V_THIRD = {
  x: BASES.third.x - BASES.home.x, // -330
  y: BASES.third.y - BASES.home.y  // -1
};

/**
 * Returns true if (x, y) lies inside fair territory between the 3rd-base and 1st-base foul lines.
 */
export function isFairTerritory(x, y) {
  const dx = x - BASES.home.x;
  const dy = y - BASES.home.y;
  // v3 x d >= 0  AND  d x v1 >= 0
  const crossThird = V_THIRD.x * dy - V_THIRD.y * dx;
  const crossFirst = dx * V_FIRST.y - dy * V_FIRST.x;
  return crossThird >= -2 && crossFirst >= -2;
}

export function distanceFromHome(x, y) {
  return Math.hypot(x - BASES.home.x, y - BASES.home.y);
}

/**
 * Automatic Home Run Gaps between outer chain-link fences!
 * If a FAIR ball rolls or flies into any of these open gaps, it escapes the playground for an automatic HR.
 */
export const FENCE_HR_GAPS = [
  {
    id: 'top_walkway_gap',
    label: 'North Walkway Gap',
    // Open asphalt walkway between upper-left play fence (x≈685) and top center-field fence (x≈790)
    test: (x, y) => x >= 680 && x <= 796 && y <= 132
  },
  {
    id: 'left_handball_gap',
    label: 'Handball Court Gap',
    // Open gap between upper basketball left fence (242,395) and lower basketball left fence (188,462)
    test: (x, y) => y >= 392 && y <= 466 && x <= 238
  },
  {
    id: 'bottom_open_gate',
    label: 'Open Sidewalk Gate',
    // Open chain-link gate onto sidewalk (only HR if ball was already ruled fair past 3rd base!)
    test: (x, y) => x >= 598 && x <= 696 && y >= 932
  }
];

/**
 * Outer chain-link perimeter fence segments.
 * Crossing OVER a segment (z > height) in fair territory = Over-the-Fence Home Run.
 * Hitting a segment (z <= height) = Live chain-link bounce (and 1-carom catchable if no ground bounce yet!).
 */
export const FENCE_SEGMENTS = [
  // Top Center / Right-Center fence
  { id: 'top_fence', x1: 792, y1: 125, x2: 1645, y2: 125, height: 105 },
  // Right Field / 1st-Base foul line fence
  { id: 'right_fence', x1: 1645, y1: 125, x2: 1905, y2: 800, height: 105 },
  // Bottom-right corner angled fence
  { id: 'bottom_right_corner', x1: 1905, y1: 800, x2: 1785, y2: 938, height: 105 },
  // Bottom sidewalk fence (right of open gate)
  { id: 'bottom_fence_east', x1: 1785, y1: 938, x2: 696, y2: 938, height: 105 },
  // Bottom sidewalk fence (left of open gate)
  { id: 'bottom_fence_west', x1: 598, y1: 938, x2: 72, y2: 938, height: 105 },
  // Open gate leaf swung inward
  { id: 'open_gate_leaf', x1: 598, y1: 938, x2: 618, y2: 860, height: 95 },
  // Lower basketball court left fence
  { id: 'lower_bball_left_fence', x1: 72, y1: 938, x2: 44, y2: 845, height: 115 },
  { id: 'lower_bball_west_fence', x1: 44, y1: 845, x2: 188, y2: 462, height: 120 },
  // Upper basketball court left fence
  { id: 'upper_bball_west_fence', x1: 242, y1: 395, x2: 320, y2: 165, height: 120 },
  // Upper-left toddler playground fence
  { id: 'upper_play_fence', x1: 320, y1: 165, x2: 684, y2: 135, height: 100 }
];

/**
 * Wooden park benches (both physical ball obstacles AND destinations for "WATER BREAK!").
 */
export const BENCHES = [
  // Right-side benches (Home Team Water Break benches)
  { id: 'bench_r1', x: 1796, y: 642, w: 42, h: 72, angle: -0.34, teamSlot: 0 },
  { id: 'bench_r2', x: 1766, y: 554, w: 42, h: 72, angle: -0.34, teamSlot: 0 },
  { id: 'bench_r3', x: 1692, y: 308, w: 42, h: 72, angle: -0.34, teamSlot: 0 },
  // Top Center-Field benches (Away Team Water Break benches)
  { id: 'bench_t1', x: 1022, y: 136, w: 78, h: 32, angle: 0, teamSlot: 1 },
  { id: 'bench_t2', x: 1120, y: 136, w: 78, h: 32, angle: 0, teamSlot: 1 },
  { id: 'bench_t3', x: 1442, y: 136, w: 78, h: 32, angle: 0, teamSlot: 1 },
  // Upper-left basketball benches (Parent hangout benches)
  { id: 'bench_ul1', x: 446, y: 164, w: 76, h: 32, angle: -0.08, teamSlot: -1 },
  { id: 'bench_ul2', x: 568, y: 155, w: 76, h: 32, angle: -0.08, teamSlot: -1 }
];

/**
 * Basketball hoops & backboards for "NOTHING BUT NET!" Swish Home Runs and Backboard Caroms!
 */
export const BASKETBALL_HOOPS = [
  {
    id: 'upper_hoop',
    name: 'Upper Basketball Hoop',
    // Ground footprint (rimX, rimY) directly underneath the painted rim, plus height rimZ
    // so screen projection (rimX, rimY - rimZ - 4) lands dead-center on the orange rim (362, 259).
    rimX: 362,
    rimY: 351,
    rimZ: 88,
    rimRadius: 19,
    backboard: { x: 345, yMin: 324, yMax: 378, zMin: 76, zMax: 128 },
    pole: { x: 306, y: 352, radius: 8 },
    courtCenter: { x: 475, y: 351 }
  },
  {
    id: 'lower_hoop',
    name: 'Lower Basketball Hoop',
    // Ground footprint (rimX, rimY) directly underneath the painted rim, plus height rimZ
    // so screen projection (rimX, rimY - rimZ - 4) lands dead-center on the orange rim (256, 616).
    rimX: 256,
    rimY: 716,
    rimZ: 96,
    rimRadius: 19,
    backboard: { x: 236, yMin: 686, yMax: 746, zMin: 84, zMax: 140 },
    pole: { x: 190, y: 724, radius: 8 },
    courtCenter: { x: 395, y: 716 }
  }
];

/**
 * Overhanging tree canopies around the top and right fences for leaf bursts & tree-branch Carom Catches!
 */
export const OVERHANGING_TREES = [
  { x: 1735, y: 190, r: 54, zMin: 108, zMax: 205 },
  { x: 1785, y: 292, r: 56, zMin: 108, zMax: 210 },
  { x: 1832, y: 412, r: 56, zMin: 108, zMax: 210 },
  { x: 1872, y: 558, r: 54, zMin: 108, zMax: 205 },
  { x: 1900, y: 682, r: 50, zMin: 108, zMax: 200 },
  { x: 865, y: 46, r: 56, zMin: 112, zMax: 210 },
  { x: 1038, y: 44, r: 58, zMin: 112, zMax: 210 },
  { x: 1235, y: 44, r: 56, zMin: 112, zMax: 210 },
  { x: 1392, y: 46, r: 54, zMin: 112, zMax: 210 },
  { x: 1552, y: 48, r: 54, zMin: 112, zMax: 210 }
];

/**
 * Chalk courts (bouncing here puffs colored sidewalk chalk!)
 */
export const CHALK_ZONES = [
  { id: 'hopscotch_top', xMin: 706, xMax: 772, yMin: 174, yMax: 285, colors: ['#f472b6', '#60a5fa', '#facc15', '#a78bfa'] },
  { id: 'four_square', xMin: 668, xMax: 778, yMin: 322, yMax: 392, colors: ['#fef08a', '#f8fafc', '#fb923c'] },
  { id: 'hopscotch_bottom', xMin: 670, xMax: 738, yMin: 452, yMax: 590, colors: ['#60a5fa', '#f87171', '#facc15', '#c084fc'] },
  { id: 'chalk_scoreboard', xMin: 610, xMax: 754, yMin: 638, yMax: 846, colors: ['#f8fafc', '#fde047', '#7dd3fc', '#fda4af'] }
];

/**
 * Closed loop waypoints along the blue two-lane running track for joggers, scooters, and bikers.
 */
export const BLUE_TRACK_WAYPOINTS = [
  { x: 895, y: 185 },
  { x: 1250, y: 185 },
  { x: 1565, y: 186 },
  { x: 1628, y: 232 },
  { x: 1715, y: 505 },
  { x: 1796, y: 785 },
  { x: 1748, y: 860 },
  { x: 1300, y: 862 },
  { x: 845, y: 860 },
  { x: 794, y: 792 },
  { x: 814, y: 500 },
  { x: 836, y: 232 }
];

/**
 * Brick apartment/school building windows top-right (light up warm amber as dusk settles)
 */
export const BUILDING_WINDOWS = [
  { x: 1823, y: 34, w: 9, h: 20, skewY: 0.46 },
  { x: 1850, y: 84, w: 9, h: 20, skewY: 0.46 },
  { x: 1893, y: 194, w: 9, h: 20, skewY: 0.48 },
  { x: 1909, y: 238, w: 8, h: 19, skewY: 0.48 }
];

/**
 * Streetlight glow positions when night falls ("STREETLIGHTS ARE ON!")
 */
export const STREETLIGHTS = [
  { x: 250, y: 985, radius: 260 },
  { x: 780, y: 985, radius: 280 },
  { x: 1340, y: 985, radius: 280 },
  { x: 1810, y: 970, radius: 260 },
  { x: 735, y: 115, radius: 240 },
  { x: 1630, y: 135, radius: 230 }
];

/**
 * Surface classification for realistic bounce restitution & rolling friction.
 */
export function getSurfaceType(x, y) {
  if (y > 940) return 'sidewalk';
  // Infield dirt cutout + basepaths
  const dMound = Math.hypot(x - 1445, y - 620);
  if (dMound < 255 && x < 1680 && y < 795) {
    // Inner grass diamond check
    if (x > 1320 && x < 1580 && y > 555 && y < 745 && dMound > 62) {
      return 'turf';
    }
    return 'dirt';
  }
  if (Math.hypot(x - BASES.home.x, y - BASES.home.y) < 72) return 'dirt';
  // Green turf rectangle
  if (x >= 885 && x <= 1690 && y >= 232 && y <= 785) return 'turf';
  // Blue running track band
  if (x >= 765 && x <= 1835 && y >= 158 && y <= 895) return 'track';
  return 'asphalt';
}

/**
 * High-value Sol Bloom schoolyard aiming landmarks for Target Glints while batting!
 */
export const AIM_TARGET_ZONES = [
  { id: 'upper_hoop', label: '🏀 SWISH = AUTO HR!', x: 362, y: 259, angleRad: Math.atan2(351 - BASES.home.y, 362 - BASES.home.x), minLoft: 0.25, color: '#f472b6' },
  { id: 'lower_hoop', label: '🏀 SWISH = AUTO HR!', x: 256, y: 616, angleRad: Math.atan2(716 - BASES.home.y, 256 - BASES.home.x), minLoft: 0.25, color: '#f472b6' },
  { id: 'north_gap', label: '⚡ FENCE GAP = HR!', x: 738, y: 132, angleRad: Math.atan2(132 - BASES.home.y, 738 - BASES.home.x), maxLoft: 0.4, color: '#fde047' },
  { id: 'handball_gap', label: '⚡ HANDBALL GAP = HR!', x: 225, y: 428, angleRad: Math.atan2(428 - BASES.home.y, 225 - BASES.home.x), maxLoft: 0.4, color: '#fde047' },
  { id: 'right_carom', label: '🌳 CAROM RISK!', x: 1695, y: 315, angleRad: Math.atan2(315 - BASES.home.y, 1695 - BASES.home.x), minLoft: 0.15, color: '#fb923c' }
];

export const DEFENSIVE_SHIFTS = [
  { id: 'standard', label: 'Standard', short: 'STD', desc: 'Balanced infield & outfield coverage' },
  { id: 'infieldIn', label: 'Infield In', short: 'IN', desc: 'Guard against grounders & fast plays home' },
  { id: 'deepTrack', label: 'Back to Track', short: 'DEEP', desc: 'Guard fence gaps & basketball-court bombs' },
  { id: 'shiftPull', label: 'Shift Left (Pull)', short: 'PULL', desc: 'Overload Left Field against pull kickers' }
];

/**
 * Adaptive Defensive Formations for 5 to 10 fielders + Team Captain Shift Modifiers!
 * Notice at 8 players (our standard starting size):
 *   Dedicated Catcher (C), Pitcher (P), 1B, 2B, 3B, LF/SS Hybrid (Left Fielder covers Shortstop!), CF, RF.
 */
export function getDefensiveFormation(playerCount, shiftId = 'standard') {
  const count = Math.max(5, Math.min(10, playerCount));
  let slots;
  switch (count) {
    case 10:
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B', x: 1582, y: 515 },
        { role: '2B', x: 1418, y: 492 },
        { role: 'SS', x: 1265, y: 618 },
        { role: '3B', x: 1304, y: 734 },
        { role: 'ROV', x: 1120, y: 495 },
        { role: 'LF', x: 965, y: 645 },
        { role: 'CF', x: 1135, y: 318 },
        { role: 'RF', x: 1445, y: 312 }
      ];
      break;
    case 9:
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B', x: 1582, y: 515 },
        { role: '2B', x: 1415, y: 495 },
        { role: 'SS', x: 1265, y: 622 },
        { role: '3B', x: 1304, y: 734 },
        { role: 'LF', x: 985, y: 615 },
        { role: 'CF', x: 1148, y: 332 },
        { role: 'RF', x: 1442, y: 318 }
      ];
      break;
    case 8:
    default:
      // Official Sol Bloom 8-player alignment: Dedicated Catcher + LF also covers Shortstop!
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B', x: 1582, y: 515 },
        { role: '2B', x: 1402, y: 498 },
        { role: '3B', x: 1304, y: 734 },
        { role: 'LF/SS', x: 1145, y: 605 },
        { role: 'CF', x: 1145, y: 345 },
        { role: 'RF', x: 1442, y: 322 }
      ];
      break;
    case 7:
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B', x: 1580, y: 515 },
        { role: '2B', x: 1385, y: 505 },
        { role: '3B', x: 1304, y: 734 },
        { role: 'LF/SS', x: 1105, y: 575 },
        { role: 'CF/RF', x: 1310, y: 335 }
      ];
      break;
    case 6:
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B', x: 1578, y: 520 },
        { role: '3B', x: 1304, y: 734 },
        { role: 'LF/SS', x: 1130, y: 575 },
        { role: 'CF/RF', x: 1330, y: 348 }
      ];
      break;
    case 5:
      slots = [
        { role: 'P', x: MOUND.x, y: MOUND.y },
        { role: 'C', x: CATCHER_SPOT.x, y: CATCHER_SPOT.y },
        { role: '1B/RF', x: 1545, y: 470 },
        { role: '3B/SS', x: 1265, y: 695 },
        { role: 'OF', x: 1175, y: 415 }
      ];
      break;
  }

  if (shiftId === 'standard') return slots;

  return slots.map((s) => {
    if (s.role === 'P' || s.role === 'C') return s;
    const isOutfield = s.role.includes('F') || s.role === 'ROV' || s.role === 'OF';
    let { x, y } = s;

    if (shiftId === 'infieldIn') {
      // Pull everyone noticeably closer toward Home Plate to cut down grounders & play at the plate!
      x += (BASES.home.x - x) * (isOutfield ? 0.14 : 0.22);
      y += (BASES.home.y - y) * (isOutfield ? 0.14 : 0.22);
    } else if (shiftId === 'deepTrack') {
      // Outfield backs all the way onto the blue running track / edge of hopscotch; infield plays deep!
      if (isOutfield) {
        x += (x - BASES.home.x) * 0.34;
        y += (y - BASES.home.y) * 0.30;
      } else {
        x += (x - BASES.home.x) * 0.12;
        y += (y - BASES.home.y) * 0.12;
      }
    } else if (shiftId === 'shiftPull') {
      // Overload Left Field / 3rd-base side (lower Y -> higher Y toward 3B line & further Left X!)
      x -= isOutfield ? 155 : 65;
      y += isOutfield ? 115 : 42;
    }

    return {
      role: s.role,
      x: Math.max(660, Math.min(1620, Math.round(x))),
      y: Math.max(185, Math.min(755, Math.round(y)))
    };
  });
}
