/**
 * Sol Bloom Kickball — Live In-Browser Roster Preview & Character Editor
 */

import { loadActiveRoster, saveCustomRoster, resetCustomRoster, COACH_CONFIG, TODDLER_SIBLINGS, DEFAULT_KIDS_ROSTER } from '../../roster.js';
import { drawCharacter, getKidAgeScale } from '../entities/KidRenderer.js';
import { SoundSystem } from '../audio/SoundSystem.js';

const editorSound = new SoundSystem();

const ANIMS = [
  { id: 'idle', label: 'Idle' },
  { id: 'run', label: 'Run' },
  { id: 'kickWindup', label: 'Kick Windup' },
  { id: 'kickFollow', label: 'Kick!' },
  { id: 'pitch', label: 'Pitch' },
  { id: 'dive', label: 'Dive' },
  { id: 'waterBreak', label: '💧 Water Break' },
  { id: 'whistle', label: 'Whistle' },
  { id: 'callSafe', label: 'Safe!' },
  { id: 'callOut', label: 'Out!' }
];

const HAIR_STYLES = ['short', 'curls', 'braids', 'afroPuffs', 'ponytail', 'messyPonytail', 'pigtails', 'messy', 'longMessy', 'spiky', 'buzz', 'bob', 'longWavy', 'sidePart', 'coachSaltPepper'];
const HATS = ['none', 'capForward', 'capBackward', 'beanie', 'headband', 'bucket', 'bikeHelmet'];
const GLASSES = ['none', 'round', 'square', 'sport'];
const TOP_STYLES = ['tee', 'polo', 'hoodie', 'striped', 'rainbow', 'ringer', 'jersey', 'graphicTee', 'buttonShirt'];
const BOTTOM_STYLES = ['shorts', 'cargoShorts', 'joggers', 'athleticSkirt', 'longSkirt', 'jeans'];
const BUILDS = ['slim', 'athletic', 'tall', 'compact', 'stocky', 'adult'];
const HEAD_SHAPES = ['round', 'oval', 'square', 'heart', 'wide'];
const EXPRESSIONS = ['grin', 'cheerful', 'confident', 'smirk', 'focused', 'serious'];
const PROPS = ['none', 'headphones', 'cheekBandage', 'kneeBandage', 'wristbands', 'scrunchies', 'backpack', 'fannyPack', 'cape', 'clipboard', 'chain', 'watch', 'hockeyStick'];
const EMBLEMS = ['none', 'star', 'bolt', 'target', 'heart', 'pizza', 'crown'];

let state = loadActiveRoster();
let selectedKey = 'coach'; // 'coach' or index 0..N
let currentAnim = 'idle';
let animTime = 0;

const listEl = document.getElementById('roster-list');
const countLabel = document.getElementById('roster-count-label');
const inspectorEl = document.getElementById('inspector-panel');
const previewCanvas = document.getElementById('preview-canvas');
const pCtx = previewCanvas.getContext('2d');
const animPillsEl = document.getElementById('anim-pills');
const btnDeleteKid = document.getElementById('btn-delete-kid');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toastEl.style.display = 'none';
  }, 2400);
}

function getSelectedSubject() {
  if (selectedKey === 'coach') return { isCoach: true, isToddler: false, data: state.coach };
  if (typeof selectedKey === 'string' && selectedKey.startsWith('toddler:')) {
    const idx = Number(selectedKey.slice(8));
    return { isCoach: false, isToddler: true, data: state.toddlers[idx] };
  }
  return { isCoach: false, isToddler: false, data: state.kids[selectedKey] };
}

function renderAnimPills() {
  animPillsEl.innerHTML = '';
  for (const a of ANIMS) {
    const b = document.createElement('button');
    b.className = 'anim-pill' + (currentAnim === a.id ? ' active' : '');
    b.textContent = a.label;
    b.addEventListener('click', () => {
      currentAnim = a.id;
      renderAnimPills();
    });
    animPillsEl.appendChild(b);
  }
}

function renderRosterList() {
  listEl.innerHTML = '';
  const toddlerCount = (state.toddlers || []).length;
  countLabel.textContent = `1 Coach • ${toddlerCount} Toddlers • ${state.kids.length} Kids`;

  // Coach item first
  const coachBtn = document.createElement('button');
  coachBtn.className = 'roster-item' + (selectedKey === 'coach' ? ' active' : '');
  coachBtn.innerHTML = `<span><strong>🧢 ${escapeHtml(state.coach.name)}</strong></span><small>Umpire</small>`;
  coachBtn.addEventListener('click', () => {
    selectedKey = 'coach';
    renderRosterList();
    renderInspector();
  });
  listEl.appendChild(coachBtn);

  // Toddler Siblings
  (state.toddlers || []).forEach((tod, idx) => {
    const key = `toddler:${idx}`;
    const btn = document.createElement('button');
    btn.className = 'roster-item' + (selectedKey === key ? ' active' : '');
    btn.innerHTML = `<span><strong>🧸 ${escapeHtml(tod.name)}</strong> <small>(${escapeHtml(tod.relation || 'sibling')})</small></span><small>Age ${tod.age || 3}</small>`;
    btn.addEventListener('click', () => {
      selectedKey = key;
      renderRosterList();
      renderInspector();
    });
    listEl.appendChild(btn);
  });

  state.kids.forEach((kid, idx) => {
    const btn = document.createElement('button');
    btn.className = 'roster-item' + (selectedKey === idx ? ' active' : '');
    btn.innerHTML = `<span><strong>${idx + 1}. ${escapeHtml(kid.name)}</strong> <small>"${escapeHtml(kid.nickname || '')}"</small></span><small>Age ${kid.age}</small>`;
    btn.addEventListener('click', () => {
      selectedKey = idx;
      renderRosterList();
      renderInspector();
    });
    listEl.appendChild(btn);
  });

  btnDeleteKid.hidden = selectedKey === 'coach' || (typeof selectedKey === 'string' && selectedKey.startsWith('toddler:')) || state.kids.length <= 16;
}

function renderInspector() {
  const { isCoach, isToddler, data } = getSelectedSubject();
  const app = data.appearance;

  const heading = isCoach
    ? 'Coach Identity'
    : isToddler
      ? 'Toddler Sibling Identity'
      : 'Kid Identity & Playground Personality';

  let html = `<h3>${heading}</h3>
    <div class="form-grid">
      <div class="field">
        <label>Name</label>
        <input type="text" data-prop="name" value="${escapeAttr(data.name)}" />
      </div>`;

  if (isToddler) {
    html += `
      <div class="field">
        <label>Relation</label>
        <select data-prop="relation">
          <option value="brother" ${data.relation !== 'sister' ? 'selected' : ''}>Little Brother</option>
          <option value="sister" ${data.relation === 'sister' ? 'selected' : ''}>Little Sister</option>
        </select>
      </div>
      <div class="field">
        <label>Age</label>
        <select data-prop="age">
          ${[2, 3, 3.5, 4, 5].map((n) => `<option value="${n}" ${Number(data.age || 3) === n ? 'selected' : ''}>${n} years old</option>`).join('')}
        </select>
      </div>`;
  } else if (!isCoach) {
    html += `
      <div class="field">
        <label>Nickname</label>
        <input type="text" data-prop="nickname" value="${escapeAttr(data.nickname || '')}" />
      </div>
      <div class="field">
        <label>Age (6–12 scales height)</label>
        <select data-prop="age">
          ${[6, 7, 8, 9, 10, 11, 12].map((n) => `<option value="${n}" ${Number(data.age) === n ? 'selected' : ''}>${n} years old</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Kicking Foot</label>
        <select data-prop="footedness">
          <option value="R" ${data.footedness !== 'L' ? 'selected' : ''}>Right-Footed</option>
          <option value="L" ${data.footedness === 'L' ? 'selected' : ''}>Left-Footed</option>
        </select>
      </div>
      <div class="field">
        <label>Signature Quirk</label>
        <input type="text" data-prop="quirk" value="${escapeAttr(data.quirk || '')}" />
      </div>
      <div class="field">
        <label>Younger 3–4yo Sibling at Park?</label>
        <select data-prop="hasToddlerSibling">
          <option value="false" ${!data.hasToddlerSibling ? 'selected' : ''}>No</option>
          <option value="true" ${data.hasToddlerSibling ? 'selected' : ''}>Yes (Chases toddler if they wander on!)</option>
        </select>
      </div>
      <div class="field wide">
        <label>Favorite Playground Quote</label>
        <input type="text" data-prop="quote" value="${escapeAttr(data.quote || '')}" />
      </div>`;
  }

  html += `</div>
    <h3>Appearance &amp; Outfit</h3>
    <div class="form-grid">
      <div class="field">
        <label>Skin Tone</label>
        <input type="color" data-app="skin" value="${toHex(app.skin, '#e8be9e')}" />
      </div>
      <div class="field">
        <label>Hair Style</label>
        <select data-app="hairStyle">
          ${HAIR_STYLES.map((s) => `<option value="${s}" ${app.hairStyle === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Hair Color</label>
        <input type="color" data-app="hairColor" value="${toHex(app.hairColor, '#221c18')}" />
      </div>
      ${isCoach || app.hairStyle === 'coachSaltPepper' ? `
      <div class="field">
        <label>Greying Highlight Color</label>
        <input type="color" data-app="hairHighlight" value="${toHex(app.hairHighlight, '#9ea6b2')}" />
      </div>` : ''}
      <div class="field">
        <label>Hat / Headwear</label>
        <select data-app="hat">
          ${HATS.map((s) => `<option value="${s}" ${(app.hat || 'none') === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Hat / Headband Color</label>
        <input type="color" data-app="hatColor" value="${toHex(app.hatColor, '#2563eb')}" />
      </div>
      <div class="field">
        <label>Glasses</label>
        <select data-app="glasses">
          ${GLASSES.map((s) => `<option value="${s}" ${(app.glasses || 'none') === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Glasses Frame Color</label>
        <input type="color" data-app="glassesColor" value="${toHex(app.glassesColor, '#1e293b')}" />
      </div>
      <div class="field">
        <label>Shirt / Top Style</label>
        <select data-app="topStyle">
          ${TOP_STYLES.map((s) => `<option value="${s}" ${app.topStyle === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Shirt Primary Color</label>
        <input type="color" data-app="topColor" value="${toHex(app.topColor, '#3b82f6')}" />
      </div>
      <div class="field">
        <label>Shirt Accent / Stripe Color</label>
        <input type="color" data-app="topAccent" value="${toHex(app.topAccent, '#ffffff')}" />
      </div>
      <div class="field">
        <label>Pants / Shorts Style</label>
        <select data-app="bottomStyle">
          ${BOTTOM_STYLES.map((s) => `<option value="${s}" ${app.bottomStyle === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Pants / Shorts Color</label>
        <input type="color" data-app="bottomColor" value="${toHex(app.bottomColor, '#1e293b')}" />
      </div>
      <div class="field">
        <label>Socks Color</label>
        <input type="color" data-app="socksColor" value="${toHex(app.socksColor, '#ffffff')}" />
      </div>
      <div class="field">
        <label>Sneakers Color</label>
        <input type="color" data-app="shoeColor" value="${toHex(app.shoeColor, '#dc2626')}" />
      </div>
      <div class="field">
        <label>Second Sneaker Color (mismatch)</label>
        <input type="color" data-app="shoeColorAlt" value="${toHex(app.shoeColorAlt || app.shoeColor, '#dc2626')}" />
      </div>
      <div class="field">
        <label>Body Build</label>
        <select data-app="build">
          ${BUILDS.map((s) => `<option value="${s}" ${(app.build || (isCoach ? 'adult' : 'athletic')) === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Height Adjustment: <strong id="val-heightScale" style="color:#fde047">${Math.round((Number(app.heightScale) || 1) * 100)}%</strong></label>
        <input type="range" min="0.80" max="1.20" step="0.02" data-app-num="heightScale" value="${Number(app.heightScale) || 1}" />
      </div>
      <div class="field">
        <label>Head Shape</label>
        <select data-app="headShape">
          ${HEAD_SHAPES.map((s) => `<option value="${s}" ${(app.headShape || (isCoach ? 'square' : 'round')) === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Facial Expression</label>
        <select data-app="expression">
          ${EXPRESSIONS.map((s) => `<option value="${s}" ${(app.expression || (isCoach ? 'serious' : 'grin')) === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Signature Prop</label>
        <select data-app="prop">
          ${PROPS.map((s) => `<option value="${s}" ${(app.prop || 'none') === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Shirt Emblem</label>
        <select data-app="emblem">
          ${EMBLEMS.map((s) => `<option value="${s}" ${(app.emblem || 'none') === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label>Jersey Number (for jersey top)</label>
        <input type="text" maxlength="3" placeholder="e.g. 1, 10, 99" data-app="jerseyNum" value="${escapeAttr(app.jerseyNum || '')}" />
      </div>
      <div class="field">
        <label>Freckles</label>
        <select data-app-bool="freckles">
          <option value="false" ${!app.freckles ? 'selected' : ''}>No</option>
          <option value="true" ${app.freckles ? 'selected' : ''}>Yes</option>
        </select>
      </div>
      <div class="field">
        <label>Braces</label>
        <select data-app-bool="braces">
          <option value="false" ${!app.braces ? 'selected' : ''}>No</option>
          <option value="true" ${app.braces ? 'selected' : ''}>Yes</option>
        </select>
      </div>
      <div class="field">
        <label>Striped Knee Socks</label>
        <select data-app-bool="stripedSocks">
          <option value="false" ${!app.stripedSocks ? 'selected' : ''}>No</option>
          <option value="true" ${app.stripedSocks ? 'selected' : ''}>Yes</option>
        </select>
      </div>
      <div class="field">
        <label>Shirt Tucked In</label>
        <select data-app-bool="tuckedIn">
          <option value="false" ${!app.tuckedIn ? 'selected' : ''}>No</option>
          <option value="true" ${app.tuckedIn ? 'selected' : ''}>Yes</option>
        </select>
      </div>
      <div class="field">
        <label>Big Hoop Earrings</label>
        <select data-app-bool="earrings">
          <option value="false" ${!app.earrings ? 'selected' : ''}>No</option>
          <option value="true" ${app.earrings ? 'selected' : ''}>Yes</option>
        </select>
      </div>
    </div>`;

  if (!isCoach && !isToddler) {
    const st = data.stats;
    const statDefs = [
      ['kickPower', 'Kick Power (Distance & Exit Speed)'],
      ['contact', 'Contact & Sweet-Spot Eye'],
      ['speed', 'Sprint & Outfield Speed'],
      ['arm', 'Throw & Pegging Arm'],
      ['pitching', 'Smooth-Roll Pitching Skill']
    ];
    html += `<h3>Kickball Attributes (1–10)</h3><div class="form-grid">`;
    for (const [k, label] of statDefs) {
      html += `
        <div class="field">
          <label>${label}: <strong id="val-${k}" style="color:#fde047">${st[k]}</strong></label>
          <input type="range" min="1" max="10" step="1" data-stat="${k}" value="${st[k]}" />
        </div>`;
    }
    html += `</div>`;
  } else if (isCoach) {
    const sampleCalls = [
      ['playBall', '🔊 Play Ball!'],
      ['strike', '🔊 Striiike!'],
      ['ballBouncy', '🔊 No Bouncies!'],
      ['foul', '🔊 Foul Ball!'],
      ['foulBunt', '🔊 Short of Line!'],
      ['out', '🔊 You\'re Out!'],
      ['pegOut', '🔊 Pegged Out!'],
      ['headShotSafe', '🔊 Head Shot Safe!'],
      ['caromOut', '🔊 Carom Catch!'],
      ['homeRun', '🔊 Home Run!!'],
      ['swishHR', '🔊 Nothing But Net!'],
      ['waterBreak', '🔊 WATER BREAK!!'],
      ['gettingDark', '🔊 Getting Dark!'],
      ['streetlights', '🔊 Streetlights!'],
      ['lastLicks', '🔊 Last Licks!!']
    ];
    html += `<h3>🔊 Audition Synthesized Coach Voice Calls</h3>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        ${sampleCalls.map(([k, lbl]) => `<button type="button" class="anim-pill" data-voice="${k}">${lbl}</button>`).join('')}
      </div>`;
  }

  inspectorEl.innerHTML = html;

  inspectorEl.querySelectorAll('[data-voice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-voice');
      currentAnim = k.includes('Safe') ? 'callSafe' : k.includes('Out') || k === 'out' ? 'callOut' : 'whistle';
      renderAnimPills();
      editorSound.unlock();
      editorSound.playWhistle(k === 'waterBreak' || k === 'streetlights' ? 'long' : 'short');
      editorSound.playCoachCall(k, data.voiceClips, 150, k);
    });
  });

  // Bind live input listeners
  inspectorEl.querySelectorAll('[data-prop]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.getAttribute('data-prop');
      if (k === 'age') data.age = Number(el.value);
      else if (k === 'hasToddlerSibling') data.hasToddlerSibling = el.value === 'true';
      else data[k] = el.value;
      renderRosterList();
    });
  });

  inspectorEl.querySelectorAll('[data-app]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.getAttribute('data-app');
      app[k] = el.value;
      if (k === 'shoeColor' && !app.shoeColorAlt) {
        const altEl = inspectorEl.querySelector('[data-app="shoeColorAlt"]');
        if (altEl) altEl.value = el.value;
      }
      if (k === 'hairStyle') renderInspector();
    });
  });

  inspectorEl.querySelectorAll('[data-app-bool]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.getAttribute('data-app-bool');
      app[k] = el.value === 'true';
    });
  });

  inspectorEl.querySelectorAll('[data-app-num]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.getAttribute('data-app-num');
      app[k] = Number(el.value);
      const badge = document.getElementById(`val-${k}`);
      if (badge) badge.textContent = `${Math.round(app[k] * 100)}%`;
    });
  });

  inspectorEl.querySelectorAll('[data-stat]').forEach((el) => {
    el.addEventListener('input', () => {
      const k = el.getAttribute('data-stat');
      data.stats[k] = Number(el.value);
      const badge = document.getElementById(`val-${k}`);
      if (badge) badge.textContent = el.value;
    });
  });
}

document.getElementById('btn-add-kid').addEventListener('click', () => {
  const num = state.kids.length + 1;
  const newKid = {
    id: `kid_${Date.now()}`,
    name: `New Kid ${num}`,
    nickname: 'Rookie',
    age: 9,
    footedness: 'R',
    hasToddlerSibling: false,
    appearance: {
      skin: '#e8be9e',
      hairStyle: 'curls',
      hairColor: '#29201b',
      hat: 'capForward',
      hatColor: '#2563eb',
      glasses: 'none',
      glassesColor: '#1e293b',
      topStyle: 'hoodie',
      topColor: '#f43f5e',
      topAccent: '#ffe4e6',
      bottomStyle: 'shorts',
      bottomColor: '#1e293b',
      socksColor: '#ffffff',
      shoeColor: '#e11d48',
      build: 'athletic',
      headShape: 'round',
      expression: 'grin',
      prop: 'none',
      emblem: 'star',
      jerseyNum: '',
      freckles: false,
      stripedSocks: false
    },
    stats: { kickPower: 7, contact: 7, speed: 7, arm: 7, pitching: 7 },
    quirk: 'Playground Regular',
    quote: 'Put me in, Coach J!'
  };
  state.kids.push(newKid);
  selectedKey = state.kids.length - 1;
  renderRosterList();
  renderInspector();
  showToast(`Added ${newKid.name}!`);
});

btnDeleteKid.addEventListener('click', () => {
  if (selectedKey === 'coach' || state.kids.length <= 16) return;
  const removed = state.kids.splice(selectedKey, 1)[0];
  selectedKey = Math.max(0, selectedKey - 1);
  renderRosterList();
  renderInspector();
  showToast(`Removed ${removed.name}`);
});

document.getElementById('btn-save').addEventListener('click', () => {
  saveCustomRoster(state.coach, state.kids, state.toddlers);
  showToast('Saved! Ready to play on the Playground!');
});

document.getElementById('btn-reset').addEventListener('click', () => {
  resetCustomRoster();
  state = {
    coach: structuredClone(COACH_CONFIG),
    kids: structuredClone(DEFAULT_KIDS_ROSTER),
    toddlers: structuredClone(TODDLER_SIBLINGS)
  };
  selectedKey = 'coach';
  renderRosterList();
  renderInspector();
  showToast('Reset to default Sol Bloom roster.');
});

document.getElementById('btn-export').addEventListener('click', async () => {
  const code = `// Paste into roster.js to make your customizations permanent!\n` +
    `export const COACH_CONFIG = ${JSON.stringify(state.coach, null, 2)};\n\n` +
    `export const TODDLER_SIBLINGS = ${JSON.stringify(state.toddlers, null, 2)};\n\n` +
    `export const DEFAULT_KIDS_ROSTER = ${JSON.stringify(state.kids, null, 2)};\n`;
  try {
    await navigator.clipboard.writeText(code);
    showToast('Copied roster.js code to clipboard!');
  } catch (_) {
    showToast('Saved to browser! (Clipboard blocked in this tab)');
  }
  saveCustomRoster(state.coach, state.kids, state.toddlers);
});

// Keep the canvas backing store matched to its rendered CSS size (and DPR)
// so sprites maintain a 1:1 aspect ratio across mobile portrait, tablet, and desktop.
let previewWidth = previewCanvas.width;
let previewHeight = previewCanvas.height;

function syncPreviewCanvasSize() {
  const rect = previewCanvas.getBoundingClientRect();
  const cssW = Math.max(1, Math.round(rect.width));
  const cssH = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelW = Math.round(cssW * dpr);
  const pixelH = Math.round(cssH * dpr);

  if (previewCanvas.width !== pixelW || previewCanvas.height !== pixelH) {
    previewCanvas.width = pixelW;
    previewCanvas.height = pixelH;
  }
  pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  previewWidth = cssW;
  previewHeight = cssH;
}

// Live preview animation loop
let lastT = performance.now();
function previewLoop(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  animTime += dt;

  syncPreviewCanvasSize();
  pCtx.clearRect(0, 0, previewWidth, previewHeight);

  // Subtle chalk foul line across preview stage (aligned with 65–66% grass/dirt edge)
  const foulY = Math.round(previewHeight * (191 / 290));
  pCtx.strokeStyle = 'rgba(255,255,255,0.65)';
  pCtx.lineWidth = 3;
  pCtx.beginPath();
  pCtx.moveTo(0, foulY);
  pCtx.lineTo(previewWidth, foulY);
  pCtx.stroke();

  const { isCoach, isToddler, data } = getSelectedSubject();
  const ageScale = isCoach ? 1.0 : isToddler ? 1.18 : getKidAgeScale(data.age);
  const stageScale = Math.min(previewHeight / 290, previewWidth / 240);

  drawCharacter(pCtx, {
    x: previewWidth * 0.5,
    y: previewHeight * (244 / 290),
    scale: 1.75 * stageScale * ageScale,
    kind: isCoach ? 'coach' : isToddler ? 'toddler' : 'kid',
    appearance: data.appearance,
    facing: 1,
    anim: isToddler && currentAnim === 'run' ? 'toddlerRun' : currentAnim,
    animTime,
    teamColor: isCoach || isToddler ? null : '#38bdf8',
    isSelected: !isCoach && !isToddler,
    hasBall: currentAnim === 'pitch',
    label: isCoach
      ? data.name
      : isToddler
        ? `${data.name} (${data.age || 3}yo ${data.relation || 'sibling'})`
        : `${data.name} "${data.nickname || ''}"`
  });

  requestAnimationFrame(previewLoop);
}

function toHex(val, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(val || '') ? val : fallback;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function escapeAttr(s) {
  return escapeHtml(s);
}

renderAnimPills();
renderRosterList();
renderInspector();
requestAnimationFrame(previewLoop);
