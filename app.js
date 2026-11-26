'use strict';
const D = window.SC_DATA;
const ITEMS = new Map(D.items.map(i => [i.id, i]));
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// ---------- icons ----------
const ICON = {
  WeaponGun: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  Missile: '<path d="M4 20l4-1 9-9a3 3 0 0 0 0-4l-1-1a3 3 0 0 0-4 0l-9 9-1 4zM6 14l4 4M14 4l6-2-2 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  Shield: '<path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6v12" stroke="currentColor" stroke-width="1.5" opacity=".6"/>',
  PowerPlant: '<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  Cooler: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  QuantumDrive: '<circle cx="12" cy="12" r="3" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="4" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="10" ry="4" fill="none" stroke="currentColor" stroke-width="1.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" fill="none" stroke="currentColor" stroke-width="1.6" transform="rotate(-60 12 12)"/>',
  Radar: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.4" opacity=".6"/><path d="M12 12 19 6" stroke="currentColor" stroke-width="2"/>',
  Turret: '<path d="M4 18h16M7 18v-4a5 5 0 0 1 10 0v4M12 9V3" fill="none" stroke="currentColor" stroke-width="2"/>',
  Stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="2"/>',
  Shop: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="10" cy="20" r="1.5" fill="currentColor"/><circle cx="17" cy="20" r="1.5" fill="currentColor"/>',
  Signature: '<path d="M2 12h3l3-7 4 14 3-9 2 2h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
const icon = k => `<svg viewBox="0 0 24 24">${ICON[k] || ICON.Stats}</svg>`;

const KIND_LABEL = { WeaponGun: 'Weapons', Missile: 'Missiles', Shield: 'Shields', PowerPlant: 'Power Plants', Cooler: 'Coolers', QuantumDrive: 'Quantum Drives', Radar: 'Radar' };
const KINDS = Object.keys(KIND_LABEL);
const DMG_COLOR = { physical: 'var(--phys)', energy: 'var(--energy)', distortion: 'var(--dist)', thermal: 'var(--therm)' };

// ---------- formatting ----------
const fmt = (n, d = 0) => (n == null || Number.isNaN(n) ? '—' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }));
const kfmt = n => (n == null ? '—' : Math.abs(n) >= 1e6 ? fmt(n / 1e6, 2) + 'M' : Math.abs(n) >= 1e4 ? fmt(n / 1e3, 1) + 'k' : fmt(n, 0));
const dur = s => (s == null ? '—' : s < 60 ? fmt(s, 1) + 's' : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`);

// ---------- table columns per component kind ----------
// [header, getter, decimals, higherIsBetter]
const COLS = {
  WeaponGun: [['Type', i => i.w?.kind], ['DPS', i => i.w?.dps, 1, 1], ['Alpha', i => i.w?.alpha, 1, 1], ['RPM', i => i.w?.rpm, 0, 1], ['Range m', i => i.w?.range, 0, 1], ['Speed m/s', i => i.w?.speed, 0, 1], ['Ammo', i => i.w?.ammo || null, 0, 1], ['Power', i => i.pwr, 1, 0], ['EM', i => i.em, 0, 0]],
  Missile: [['Tracking', i => i.ms?.signal], ['Damage', i => i.ms?.dmg, 0, 1], ['Lock s', i => i.ms?.lock, 1, 0], ['Lock range m', i => i.ms?.range, 0, 1], ['Speed m/s', i => i.ms?.speed, 0, 1]],
  Shield: [['HP', i => i.sh?.hp, 0, 1], ['Regen/s', i => i.sh?.regen, 0, 1], ['Dmg delay s', i => i.sh?.delay, 2, 0], ['Down delay s', i => i.sh?.down, 2, 0], ['Power', i => i.pwr, 1, 0], ['Cooling', i => i.cool, 1, 0], ['EM', i => i.em, 0, 0]],
  PowerPlant: [['Output', i => i.pwrGen, 0, 1], ['Cooling', i => i.cool, 1, 0], ['EM', i => i.em, 0, 0], ['HP', i => i.hp, 0, 1]],
  Cooler: [['Cooling', i => i.coolGen, 0, 1], ['Power', i => i.pwr, 1, 0], ['IR', i => i.ir, 0, 0], ['EM', i => i.em, 0, 0], ['HP', i => i.hp, 0, 1]],
  QuantumDrive: [['Speed Mm/s', i => i.qd?.speed / 1e6, 1, 1], ['Spool s', i => i.qd?.spool, 1, 0], ['Cooldown s', i => i.qd?.cd, 1, 0], ['Fuel /Gm', i => i.qd?.fuel, 4, 0], ['Power', i => i.pwr, 1, 0], ['EM', i => i.em, 0, 0]],
  Radar: [['Power', i => i.pwr, 1, 0], ['Cooling', i => i.cool, 1, 0], ['EM', i => i.em, 0, 0], ['HP', i => i.hp, 0, 1]],
};
for (const k in COLS) COLS[k].push(['Price aUEC', i => i.buy?.[0]?.p ?? null, 0, 0]);
const MAIN_COL = { WeaponGun: 1, Missile: 1, Shield: 0, PowerPlant: 0, Cooler: 0, QuantumDrive: 0, Radar: 2 };
const HAS_STATS = { WeaponGun: i => i.w?.dps, Missile: i => i.ms?.dmg, Shield: i => i.sh?.hp, PowerPlant: i => i.pwrGen, Cooler: i => i.coolGen, QuantumDrive: i => i.qd?.speed, Radar: () => true };

// usable catalogue per kind: has stats, deduped by name+size (API lists cosmetic variants separately)
const CATALOG = {};
for (const k of KINDS) {
  const seen = new Set();
  CATALOG[k] = D.items.filter(i => i.type === k && HAS_STATS[k](i) && !/placeholder|\btest\b/i.test(i.name) && i.sub !== 'GroundVehicleMissile')
    .sort((a, b) => (b.buy?.length || 0) - (a.buy?.length || 0)) // dedupe keeps the variant that has shop prices
    .filter(i => { const key = i.name + '|' + i.size; return !seen.has(key) && seen.add(key); });
}

// ---------- ship slot tree ----------
const LEAF = new Set(['WeaponGun', 'Missile', 'PowerPlant', 'Cooler', 'Shield', 'QuantumDrive', 'Radar']);
function slotKind(p) {
  if (LEAF.has(p.t)) return p.t;
  if (p.t === 'Turret' && !p.ports.length && p.ct.includes('WeaponGun')) return 'WeaponGun'; // empty mount takes a gun directly
  return null;
}
function collect(ports, path = '', turret = false, parent = null, out = []) {
  ports.forEach((p, i) => {
    const pp = path ? `${path}.${i}` : String(i);
    const t = turret || p.t === 'TurretBase' || /Manned|PDC|Ball|Top|Bottom|Remote/.test(p.st || '');
    const kind = slotKind(p);
    if (kind) out.push({ path: pp, port: p, kind, turret: t, pdc: /PDC/.test(p.st || '') || /pdc/i.test(p.n), parent });
    else collect(p.ports, pp, t, pp, out);
  });
  return out;
}

// ---------- state ----------
let ship = null, slots = [], over = {}, stock = null;
const itemFor = sl => {
  const id = sl.path in over ? over[sl.path] : sl.port.item;
  return id === 'none' ? null : ITEMS.get(id) || (id ? { name: sl.port.iname || 'Unknown', type: sl.kind, size: sl.port.max, missing: true } : null);
};

function computeStats(slots, itemOf) {
  const s = { dps: 0, alpha: 0, tdps: 0, talpha: 0, dmg: {}, guns: 0, tguns: 0, mCount: 0, mDmg: 0, shHp: 0, shRegen: 0, shDelay: 0,
    pGen: 0, pUse: 0, pQd: 0, pShield: 0, cGen: 0, cUse: 0, em: 0, ir: 0, qd: null };
  for (const sl of slots) {
    const it = itemOf(sl);
    if (!it || it.missing) continue;
    if (it.w && !sl.pdc) {
      if (sl.turret) { s.tdps += it.w.dps || 0; s.talpha += it.w.alpha || 0; s.tguns++; }
      else {
        s.dps += it.w.dps || 0; s.alpha += it.w.alpha || 0; s.guns++;
        const tot = Object.values(it.w.dmg).reduce((a, b) => a + b, 0) || 1;
        for (const [t, v] of Object.entries(it.w.dmg)) s.dmg[t] = (s.dmg[t] || 0) + (it.w.dps || 0) * v / tot;
      }
    }
    if (it.ms) { s.mCount++; s.mDmg += it.ms.dmg || 0; }
    if (it.sh) { s.shHp += it.sh.hp; s.shRegen += it.sh.regen; s.shDelay = Math.max(s.shDelay, it.sh.delay || 0); }
    if (it.qd && !s.qd) s.qd = it.qd;
    if (it.type === 'PowerPlant') s.pGen += it.pwrGen || 0;
    else if (it.type === 'QuantumDrive') s.pQd += it.pwr || 0;
    else if (it.type === 'Shield') s.pShield += it.pwr || 0;
    else s.pUse += it.pwr || 0;
    if (it.type === 'Cooler') s.cGen += it.coolGen || 0; else s.cUse += it.cool || 0;
    s.em += it.em || 0; s.ir += it.ir || 0;
  }
  // flight controller, life support etc. aren't swappable slots here; take their draw from the ship data
  const g = ship.power?.used_segments_grouped || {};
  s.pUse += Object.entries(g).filter(([k]) => !LEAF.has(k)).reduce((a, [, v]) => a + v, 0);
  if (s.qd && ship.qfuel) s.qRange = ship.qfuel / s.qd.fuel; // Gm; fuel requirement is per Gm travelled
  return s;
}

function setShip(sh, overrides = {}) {
  ship = sh; over = overrides; slots = collect(ship.ports);
  stock = computeStats(slots, sl => ITEMS.get(sl.port.item));
  render();
}

// ---------- render: hero + slots ----------
function renderHero() {
  $('#heroImg').style.backgroundImage = ship.img ? `url("${ship.img.replace('/600px-', '/1600px-')}"), url("${ship.img}")` : '';
  $('#heroMfr').textContent = ship.mfr || '';
  $('#heroName').textContent = ship.name;
  const c = [['Role', [ship.career, ship.role].filter(Boolean).join(' · ')], ['Size', ship.size?.en_EN ?? ship.size], ['Crew', ship.crew], ['Cargo', ship.cargo ? ship.cargo + ' SCU' : 0],
    ['Hull HP', kfmt(ship.hp)], ['SCM', ship.speed?.scm && ship.speed.scm + ' m/s'], ['NAV max', ship.speed?.max && fmt(ship.speed.max) + ' m/s'], ['Mass', kfmt(ship.mass) + ' kg']];
  $('#heroChips').innerHTML = c.filter(x => x[1]).map(([k, v]) => `<span class="chip">${k}<b>${esc(v)}</b></span>`).join('');
}

function slotCard(sl, qty = 1, paths = [sl.path]) {
  const it = itemFor(sl);
  const changed = paths.some(p => p in over);
  const locked = sl.port.ed === false;
  let kv = '';
  if (it?.w) kv = `<b>${fmt(it.w.dps, 0)}</b> dps <b>${fmt(it.w.alpha, 0)}</b> alpha`;
  else if (it?.ms) kv = `<b>${fmt(it.ms.dmg)}</b> dmg · ${esc(it.ms.signal || '')}`;
  else if (it?.sh) kv = `<b>${kfmt(it.sh.hp)}</b> hp <b>${fmt(it.sh.regen)}</b>/s`;
  else if (it?.type === 'PowerPlant') kv = `<b>${fmt(it.pwrGen)}</b> power`;
  else if (it?.type === 'Cooler') kv = `<b>${fmt(it.coolGen)}</b> cooling`;
  else if (it?.qd) kv = `<b>${fmt(it.qd.speed / 1e6, 0)}</b> Mm/s · ${fmt(it.qd.spool, 1)}s spool`;
  const sub = it ? [it.mfr, it.grade && `Grade ${it.grade}`, it.iclass].filter(Boolean).join(' · ') : 'Empty slot';
  const sz = sl.port.min && sl.port.min !== sl.port.max ? `S${sl.port.min}-${sl.port.max}` : `S${sl.port.max ?? '?'}`;
  return `<div class="slot${changed ? ' changed' : ''}${locked ? ' locked' : ''}" data-paths="${paths.join(',')}">
    <div class="thumb" ${it?.img ? `style="background-image:url('${it.img}')"` : ''}>${it?.img ? '' : icon(sl.kind)}</div>
    <div><div class="nm">${esc(it?.name || '— Empty —')}</div><div class="sm">${esc(sub)}</div>${kv ? `<div class="kv">${kv}</div>` : ''}</div>
    <span class="size-tag">${sz}</span>${qty > 1 ? `<span class="qty">×${qty}</span>` : ''}</div>`;
}

function renderSlots() {
  const groups = [
    ['Pilot Weapons', 'WeaponGun', s => s.kind === 'WeaponGun' && !s.turret],
    ['Turrets', 'Turret', s => s.kind === 'WeaponGun' && s.turret && !s.pdc],
    ['Point Defense', 'Turret', s => s.kind === 'WeaponGun' && s.pdc],
    ['Missiles', 'Missile', s => s.kind === 'Missile'],
    ['Shields', 'Shield', s => s.kind === 'Shield'],
    ['Power Plants', 'PowerPlant', s => s.kind === 'PowerPlant'],
    ['Coolers', 'Cooler', s => s.kind === 'Cooler'],
    ['Quantum Drive', 'QuantumDrive', s => s.kind === 'QuantumDrive'],
    ['Radar', 'Radar', s => s.kind === 'Radar'],
  ];
  let html = '';
  for (const [title, ic, fn] of groups) {
    const list = slots.filter(fn);
    if (!list.length) continue;
    let cards;
    if (title === 'Missiles') { // one card per rack; changing it re-arms the whole rack
      const racks = new Map();
      list.forEach(s => racks.set(s.parent, [...(racks.get(s.parent) || []), s]));
      cards = [...racks.values()].map(r => slotCard(r[0], r.length, r.map(s => s.path)));
    } else cards = list.map(s => slotCard(s));
    html += `<section class="group"><h2 class="group-h">${icon(ic)}${title}<span class="sub">${list.length}</span></h2><div class="grid">${cards.join('')}</div></section>`;
  }
  $('#slots').innerHTML = html || '<p class="muted">No configurable hardpoints for this vehicle.</p>';
}

// ---------- render: summary ----------
function delta(cur, base, d = 0, higherBetter = true) {
  const df = cur - base;
  if (!base && !cur || Math.abs(df) < 10 ** -d / 2) return '';
  const good = higherBetter ? df > 0 : df < 0;
  return `<span class="delta ${good ? 'up' : 'down'}">${df > 0 ? '+' : ''}${fmt(df, d)}</span>`;
}
function bar(use, gen, label) {
  const pct = gen ? Math.min(100, use / gen * 100) : 0;
  return `<div class="row"><span>${label}</span><b>${fmt(use, 1)} / ${fmt(gen, 0)} <span class="muted">(${fmt(gen ? use / gen * 100 : 0)}%)</span></b></div><div class="bar${use > gen ? ' over' : ''}"><i style="width:${pct}%"></i></div>`;
}
function renderSummary() {
  const s = computeStats(slots, itemFor), b = stock;
  const dmgTot = Object.values(s.dmg).reduce((a, c) => a + c, 0) || 1;
  const split = Object.entries(s.dmg).filter(([, v]) => v > 0);
  const ttk = s.dps ? (ship.shieldHp || s.shHp) : 0;
  let h = `<div class="card"><h3>${icon('WeaponGun')}Offense</h3>
    <div class="big"><div><span>Pilot DPS</span><b>${fmt(s.dps)}</b>${delta(s.dps, b.dps)}</div><div><span>Pilot Alpha</span><b>${fmt(s.alpha)}</b>${delta(s.alpha, b.alpha)}</div></div>
    ${split.length ? `<div class="dmgsplit">${split.map(([t, v]) => `<i style="width:${v / dmgTot * 100}%;background:${DMG_COLOR[t] || '#888'}"></i>`).join('')}</div>
    <div class="legend">${split.map(([t, v]) => `<span><i style="background:${DMG_COLOR[t] || '#888'}"></i>${t} ${fmt(v / dmgTot * 100)}%</span>`).join('')}</div>` : ''}
    <div style="margin-top:8px">
    <div class="row"><span>Pilot guns</span><b>${s.guns}</b></div>
    ${s.tguns ? `<div class="row"><span>Turret DPS (${s.tguns} guns)</span><b>${fmt(s.tdps)}${delta(s.tdps, b.tdps)}</b></div><div class="row"><span>Total DPS</span><b>${fmt(s.dps + s.tdps)}</b></div>` : ''}
    <div class="row"><span>Missiles</span><b>${s.mCount} × · ${fmt(s.mDmg)} dmg${delta(s.mDmg, b.mDmg)}</b></div>
    ${ttk ? `<div class="row"><span>Time to strip own shield</span><b>${dur(ttk / s.dps)}</b></div>` : ''}
    </div></div>`;
  h += `<div class="card"><h3>${icon('Shield')}Defense</h3>
    <div class="big"><div><span>Shield HP</span><b>${kfmt(s.shHp)}</b>${delta(s.shHp, b.shHp)}</div><div><span>Regen /s</span><b>${fmt(s.shRegen)}</b>${delta(s.shRegen, b.shRegen)}</div></div>
    <div style="margin-top:8px">
    <div class="row"><span>Full regen</span><b>${s.shRegen ? dur(s.shHp / s.shRegen) : '—'}</b></div>
    <div class="row"><span>Regen delay after hit</span><b>${s.shDelay ? fmt(s.shDelay, 2) + 's' : '—'}</b></div>
    <div class="row"><span>Shield faces</span><b>${esc(ship.shieldFace || '—')}</b></div>
    <div class="row"><span>Hull HP</span><b>${fmt(ship.hp)}</b></div>
    ${ship.armor?.dmg ? `<div class="row"><span>Armor dmg taken (phys / energy)</span><b>${fmt(ship.armor.dmg.physical * 100)}% / ${fmt(ship.armor.dmg.energy * 100)}%</b></div>` : ''}
    </div></div>`;
  h += `<div class="card"><h3>${icon('PowerPlant')}Power &amp; Cooling</h3>${bar(s.pUse + s.pShield, s.pGen, 'Power · combat (shields on)')}${s.pQd ? bar(s.pUse + s.pQd, s.pGen, 'Power · quantum (QD on)') : ''}${bar(s.cUse, s.cGen, 'Coolant use / capacity')}<p class="muted" style="font-size:11px;margin:8px 0 0">Segments requested at full pips. Over 100% means you must re-allocate power in the MFD.</p></div>`;
  h += `<div class="card"><h3>${icon('Signature')}Signatures</h3>
    <div class="row"><span>EM (all components on)</span><b>${kfmt(s.em)}${delta(s.em, b.em, 0, false)}</b></div>
    <div class="row"><span>IR (coolers)</span><b>${kfmt(s.ir)}${delta(s.ir, b.ir, 0, false)}</b></div>
    ${ship.armor?.sig ? `<div class="row"><span>Armor signal mult. (EM / IR / CS)</span><b>${fmt(ship.armor.sig.electromagnetic, 2)} / ${fmt(ship.armor.sig.infrared, 2)} / ${fmt(ship.armor.sig.cross_section, 2)}</b></div>` : ''}</div>`;
  const ups = Object.values(over).filter(id => id !== 'none').map(id => ITEMS.get(id)).filter(Boolean);
  if (ups.length) {
    const priced = ups.filter(i => i.buy?.length), cost = priced.reduce((a, i) => a + i.buy[0].p, 0);
    h += `<div class="card"><h3>${icon('Shop')}Upgrade Cost</h3>
      <div class="big"><div><span>Cheapest total</span><b>${fmt(cost)}</b> aUEC</div><div><span>Parts</span><b>${ups.length}</b></div></div>
      ${ups.length > priced.length ? `<p class="muted" style="font-size:11px">${ups.length - priced.length} part(s) have no known shop price.</p>` : ''}
      <button class="btn" id="toCart" style="margin-top:10px;width:100%">Add upgrades to cart</button></div>`;
  }
  if (s.qd) {
    const t = gm => s.qd.spool + gm * 1e9 / s.qd.speed;
    h += `<div class="card"><h3>${icon('QuantumDrive')}Quantum Travel</h3>
      <div class="big"><div><span>Speed</span><b>${fmt(s.qd.speed / 1e6, 0)}</b> Mm/s</div><div><span>Range</span><b>${s.qRange ? fmt(s.qRange, 0) : '—'}</b> Gm</div></div>
      <div style="margin-top:8px">
      <div class="row"><span>Spool time</span><b>${fmt(s.qd.spool, 1)}s</b></div>
      <div class="row"><span>Cooldown</span><b>${fmt(s.qd.cd, 1)}s</b></div>
      <div class="row"><span>QT fuel tank</span><b>${fmt(ship.qfuel, 2)} SCU</b></div>
      <div class="row"><span>~10 Gm jump (moon hop)</span><b>${dur(t(10))}</b></div>
      <div class="row"><span>~40 Gm jump (planet to planet)</span><b>${dur(t(40))}</b></div>
      </div></div>`;
  }
  $('#summary').innerHTML = h;
}

function render() {
  renderHero(); renderSlots(); renderSummary();
  const o = Object.entries(over).map(([p, id]) => `${p}~${id}`).join(',');
  history.replaceState(null, '', `#ship=${ship.slug}${o ? '&o=' + o : ''}`);
}

// ---------- tables (shared by picker + db) ----------
function table(kind, rows, { current, sort, onSort, compare } = {}) {
  const cols = COLS[kind];
  const head = `<th data-s="name">Item</th><th class="num" data-s="size">Size</th><th data-s="grade">Grade</th>` +
    cols.map((c, i) => `<th class="${c[2] != null ? 'num' : ''}${sort?.k === i ? ' sorted' : ''}" data-s="${i}">${c[0]}${sort?.k === i ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('');
  const body = rows.map(r => {
    if (r === 'none') return `<tr data-id="none"><td colspan="${cols.length + 3}" class="muted">— Remove component —</td></tr>`;
    return `<tr data-id="${r.id}" class="${current === r.id ? 'cur' : ''}"><td><div class="tn"><span class="ti" ${r.img ? `style="background-image:url('${r.img}')"` : ''}></span><div><b>${esc(r.name)}</b><div class="muted" style="font-size:11px">${esc(r.mfr || '')}</div></div></div></td>
      <td class="num">S${r.size}</td><td><span class="grade g-${esc(r.grade)}">${esc(r.grade || '–')}</span> <span class="muted">${esc(r.iclass || '')}</span></td>` +
      cols.map(c => {
        const v = c[1](r);
        if (c[2] == null) return `<td>${esc(v ?? '—')}</td>`;
        let cls = '';
        if (compare && c[3] != null && v != null) { const cv = c[1](compare); if (cv != null && v !== cv) cls = (v > cv) === !!c[3] ? 'better' : 'worse'; }
        return `<td class="num ${cls}">${fmt(v, c[2])}</td>`;
      }).join('') + '</tr>';
  }).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}
function sortRows(kind, rows, sort) {
  const get = sort.k === 'name' ? r => r.name : sort.k === 'size' ? r => r.size : sort.k === 'grade' ? r => r.grade || 'Z' : COLS[kind][sort.k][1];
  return [...rows].sort((a, b) => {
    const x = get(a), y = get(b);
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === 'string' ? x.localeCompare(y) : x - y) * sort.dir;
  });
}

// ---------- modal ----------
const modal = $('#modal');
const closeModal = () => modal.classList.add('hidden');
modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('.close')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

function openPicker(paths) {
  const sl = slots.find(s => s.path === paths[0]);
  if (sl.port.ed === false) return toast('This hardpoint is not swappable in-game');
  const kind = sl.kind, cur = itemFor(sl);
  const min = sl.port.min ?? sl.port.max, max = sl.port.max ?? min;
  const pool = CATALOG[kind].filter(i => i.size >= min && i.size <= max);
  let sort = { k: MAIN_COL[kind], dir: -1 }, q = '';
  $('#modalCard').innerHTML = `<div class="modal-head">${icon(kind)}<h2>${KIND_LABEL[kind]} · S${min === max ? max : min + '-' + max}${paths.length > 1 ? ` · ×${paths.length}` : ''}</h2>
    <input class="search" id="pq" placeholder="Filter…" autocomplete="off"><button class="close">×</button></div><div class="table-wrap" id="pt"></div>`;
  const draw = () => {
    const rows = sortRows(kind, pool.filter(i => !q || (i.name + ' ' + i.mfr).toLowerCase().includes(q)), sort);
    $('#pt').innerHTML = table(kind, ['none', ...rows], { current: cur?.id, sort, compare: cur?.missing ? null : cur });
  };
  $('#pq').oninput = e => { q = e.target.value.toLowerCase(); draw(); };
  $('#pt').onclick = e => {
    const th = e.target.closest('th');
    if (th) { const k = isNaN(th.dataset.s) ? th.dataset.s : +th.dataset.s; sort = { k, dir: sort.k === k ? -sort.dir : -1 }; return draw(); }
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    for (const p of paths) { const stockId = slots.find(s => s.path === p).port.item; if (tr.dataset.id === stockId) delete over[p]; else over[p] = tr.dataset.id; }
    closeModal(); render();
  };
  draw(); modal.classList.remove('hidden'); $('#pq').focus();
}

function openShipPicker() {
  const mfrs = [...new Set(D.ships.map(s => s.mfr).filter(Boolean))].sort();
  let q = '', m = '';
  $('#modalCard').innerHTML = `<div class="modal-head"><h2>Select Ship</h2><input class="search" id="sq" placeholder="Search ships…" autocomplete="off"><button class="close">×</button></div>
    <div class="ship-filters" id="sf"><button class="pill on" data-m="">All</button>${mfrs.map(x => `<button class="pill" data-m="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="ship-grid" id="sg"></div>`;
  const draw = () => {
    $('#sg').innerHTML = D.ships.filter(s => (!m || s.mfr === m) && (!q || s.full.toLowerCase().includes(q))).map(s =>
      `<button class="ship-card" data-slug="${s.slug}"><div class="im" ${s.img ? `style="background-image:url('${s.img}')"` : ''}></div><div class="tx"><b>${esc(s.name)}</b><span>${esc(s.mfr || '')} · ${esc(s.career || s.role || '')}</span></div></button>`).join('');
  };
  $('#sq').oninput = e => { q = e.target.value.toLowerCase(); draw(); };
  $('#sf').onclick = e => { const b = e.target.closest('.pill'); if (!b) return; m = b.dataset.m; $('#sf').querySelectorAll('.pill').forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#sg').onclick = e => { const c = e.target.closest('.ship-card'); if (!c) return; closeModal(); setShip(D.ships.find(s => s.slug === c.dataset.slug)); };
  draw(); modal.classList.remove('hidden'); $('#sq').focus();
}

// ---------- components database tab ----------
let dbKind = 'WeaponGun', dbSort = { k: MAIN_COL.WeaponGun, dir: -1 };
function renderDbKinds() {
  $('#dbKinds').innerHTML = KINDS.map(k => `<button data-k="${k}" class="${k === dbKind ? 'on' : ''}">${icon(k)}${KIND_LABEL[k]}</button>`).join('');
  const sizes = [...new Set(CATALOG[dbKind].map(i => i.size))].sort((a, b) => a - b);
  $('#dbSize').innerHTML = '<option value="">All sizes</option>' + sizes.map(s => `<option value="${s}">Size ${s}</option>`).join('');
}
function renderDb() {
  const q = $('#dbSearch').value.toLowerCase(), sz = $('#dbSize').value;
  const rows = sortRows(dbKind, CATALOG[dbKind].filter(i => (!q || (i.name + ' ' + i.mfr).toLowerCase().includes(q)) && (!sz || i.size == sz)), dbSort);
  $('#dbTable').innerHTML = table(dbKind, rows, { sort: dbSort });
}
function renderDetail(it) {
  const cols = COLS[it.type] || [];
  $('#dbDetail').innerHTML = `<div class="bigimg" ${it.img ? `style="background-image:url('${it.img}')"` : ''}>${it.img ? '' : icon(it.type)}</div>
    <div class="muted rj" style="letter-spacing:.25em;text-transform:uppercase">${esc(it.mfr || '')}</div><h2>${esc(it.name)}</h2>
    <div class="chips" style="margin:10px 0"><span class="chip">Size<b>${it.size}</b></span>${it.grade ? `<span class="chip">Grade<b>${esc(it.grade)}</b></span>` : ''}${it.iclass ? `<span class="chip">Class<b>${esc(it.iclass)}</b></span>` : ''}</div>
    <div class="card">${cols.map(c => `<div class="row"><span>${c[0]}</span><b>${c[2] == null ? esc(c[1](it) ?? '—') : fmt(c[1](it), c[2])}</b></div>`).join('')}
    ${it.w ? Object.entries(it.w.dmg).map(([t, v]) => `<div class="row"><span>${t} per shot</span><b>${fmt(v, 1)}</b></div>`).join('') : ''}
    <div class="row"><span>Mass</span><b>${fmt(it.mass)} kg</b></div><div class="row"><span>Durability</span><b>${fmt(it.hp)} hp</b></div>
    <div class="row"><span>Class name</span><b style="font-size:11px">${esc(it.cls)}</b></div></div>
    <div class="card" style="margin-top:12px"><h3>${icon('Shop')}Where to buy</h3>${it.buy?.length ? it.buy.map(b => `<div class="row"><span>${esc(b.shop)}<br><small>${esc(b.loc)} · ${esc(b.sys)}</small></span><b>${fmt(b.p)}</b></div>`).join('') : '<p class="muted">No known shop. Loot, crafting or pledge only.</p>'}
    <button class="btn" data-cart="${it.id}" style="margin-top:10px;width:100%">Add to cart</button></div>
    <p class="muted" style="font-size:12px;margin-top:10px">Fits on: ${esc(D.ships.filter(s => collect(s.ports).some(sl => (sl.port.item === it.id))).map(s => s.name).slice(0, 30).join(', ') || 'no stock loadouts')}</p>`;
}
$('#dbKinds').onclick = e => { const b = e.target.closest('button'); if (!b) return; dbKind = b.dataset.k; dbSort = { k: MAIN_COL[dbKind], dir: -1 }; renderDbKinds(); renderDb(); };
$('#dbSearch').oninput = renderDb;
$('#dbSize').onchange = renderDb;
$('#dbTable').onclick = e => {
  const th = e.target.closest('th');
  if (th) { const k = isNaN(th.dataset.s) ? th.dataset.s : +th.dataset.s; dbSort = { k, dir: dbSort.k === k ? -dbSort.dir : -1 }; return renderDb(); }
  const tr = e.target.closest('tr[data-id]');
  if (tr) { $('#dbTable').querySelectorAll('tr.cur').forEach(x => x.classList.remove('cur')); tr.classList.add('cur'); renderDetail(ITEMS.get(tr.dataset.id)); }
};

// ---------- wiring ----------
// ---------- shop calculator ----------
let cart = {}, pick = {};
try { ({ cart = {}, pick = {} } = JSON.parse(localStorage.getItem('lf-cart')) || {}); } catch { /* storage blocked: start empty */ }
const updateCartBadge = () => { $('#cartBadge').textContent = Object.values(cart).reduce((a, b) => a + b, 0) || ''; };
const saveCart = () => { try { localStorage.setItem('lf-cart', JSON.stringify({ cart, pick })); } catch { /* not persisted */ } renderShop(); updateCartBadge(); };
const addToCart = ids => { ids.forEach(id => { cart[id] = (cart[id] || 0) + 1; }); saveCart(); toast(`Added ${ids.length} item(s) to cart`); };

function renderShop() {
  const rows = Object.entries(cart).map(([id, q]) => ({ it: ITEMS.get(id), q })).filter(r => r.it);
  if (!rows.length) {
    $('#shopBody').innerHTML = '<div class="card"><p class="muted">Cart is empty. Add parts from the Components tab, or use "Add upgrades to cart" on a loadout.</p></div>';
    $('#shopSide').innerHTML = '';
    return;
  }
  let total = 0, unpriced = 0;
  const stops = new Map();
  const body = rows.map(({ it, q }) => {
    const ch = it.buy?.find(b => b.shop === pick[it.id]) || it.buy?.[0];
    if (ch) {
      total += ch.p * q;
      const st = stops.get(ch.shop) || { loc: ch.loc, sys: ch.sys, items: [], sum: 0 };
      st.items.push(`${q}× ${it.name}`); st.sum += ch.p * q; stops.set(ch.shop, st);
    } else unpriced++;
    return `<tr><td><div class="tn"><span class="ti" ${it.img ? `style="background-image:url('${it.img}')"` : ''}></span><div><b>${esc(it.name)}</b><div class="muted" style="font-size:11px">${esc(KIND_LABEL[it.type] || it.type)} · S${it.size}</div></div></div></td>
      <td><input type="number" min="1" value="${q}" class="search qty-in" data-q="${it.id}"></td>
      <td>${it.buy?.length ? `<select class="search" data-pick="${it.id}">${it.buy.map(b => `<option value="${esc(b.shop)}" ${b === ch ? 'selected' : ''}>${fmt(b.p)} · ${esc(b.shop)} (${esc(b.sys)})</option>`).join('')}</select>` : '<span class="muted">No known shop</span>'}</td>
      <td class="num">${ch ? fmt(ch.p) : '—'}</td><td class="num"><b>${ch ? fmt(ch.p * q) : '—'}</b></td>
      <td><button class="close" data-rm="${it.id}" title="Remove">×</button></td></tr>`;
  }).join('');
  $('#shopBody').innerHTML = `<div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Item</th><th>Qty</th><th>Shop</th><th class="num">Unit</th><th class="num">Line</th><th></th></tr></thead><tbody>${body}</tbody></table></div>`;

  // shops that stock every priced item in the cart, cheapest first
  const priced = rows.filter(r => r.it.buy?.length);
  const one = new Map();
  for (const { it, q } of priced) for (const b of it.buy) {
    const o = one.get(b.shop) || { loc: b.loc, sys: b.sys, sum: 0, seen: new Set() };
    if (!o.seen.has(it.id)) { o.seen.add(it.id); o.sum += b.p * q; }
    one.set(b.shop, o);
  }
  const full = [...one.entries()].filter(([, o]) => o.seen.size === priced.length).sort((a, b) => a[1].sum - b[1].sum).slice(0, 5);

  $('#shopSide').innerHTML = `<div class="card"><h3>${icon('Shop')}Total</h3><div class="big"><div style="grid-column:span 2"><span>Cart total</span><b>${fmt(total)}</b> aUEC</div></div>
      ${unpriced ? `<p class="muted" style="font-size:11px">${unpriced} item(s) have no known shop price and aren't counted.</p>` : ''}
      <button class="btn ghost" id="clearCart" style="margin-top:10px;width:100%">Clear cart</button></div>
    <div class="card"><h3>${icon('Radar')}Shopping route</h3>${[...stops.entries()].map(([shop, st]) => `<div class="row"><span><b style="color:var(--text)">${esc(shop)}</b><br><small>${esc(st.loc)} · ${esc(st.sys)}</small><br><small>${st.items.map(esc).join(', ')}</small></span><b>${fmt(st.sum)}</b></div>`).join('') || '<p class="muted">—</p>'}</div>
    <div class="card"><h3>${icon('Shop')}One-stop shops</h3>${full.length ? full.map(([shop, o]) => `<div class="row"><span>${esc(shop)}<br><small>${esc(o.loc)} · ${esc(o.sys)}</small></span><b>${fmt(o.sum)}</b></div>`).join('') : '<p class="muted">No single shop sells everything in your cart.</p>'}</div>
    <p class="muted" style="font-size:11px">Prices are player-reported on uexcorp.space and can be out of date.</p>`;
}
$('#tab-shop').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.q) { cart[t.dataset.q] = Math.max(1, parseInt(t.value, 10) || 1); saveCart(); }
  if (t.dataset.pick) { pick[t.dataset.pick] = t.value; saveCart(); }
});
$('#tab-shop').addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]');
  if (rm) { delete cart[rm.dataset.rm]; delete pick[rm.dataset.rm]; saveCart(); }
  if (e.target.id === 'clearCart') { cart = {}; pick = {}; saveCart(); }
});
$('#summary').addEventListener('click', e => { if (e.target.id === 'toCart') addToCart(Object.values(over).filter(id => id !== 'none' && ITEMS.has(id))); });
$('#dbDetail').addEventListener('click', e => { const b = e.target.closest('[data-cart]'); if (b) addToCart([b.dataset.cart]); });
updateCartBadge();

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2000); }
$('#slots').onclick = e => { const c = e.target.closest('.slot'); if (c) openPicker(c.dataset.paths.split(',')); };
$('#shipPickBtn').onclick = openShipPicker;
$('#resetBtn').onclick = () => { over = {}; render(); };
$('#shareBtn').onclick = () => navigator.clipboard.writeText(location.href).then(() => toast('Share link copied'), () => toast('Copy failed — use the address bar URL'));
document.querySelector('.tabs').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('hidden', t.id !== 'tab-' + b.dataset.tab));
  if (b.dataset.tab === 'db' && !$('#dbTable').innerHTML) { renderDbKinds(); renderDb(); }
  if (b.dataset.tab === 'shop') renderShop();
};
$('#dataMeta').textContent = `${D.ships.length} ships · ${D.items.length} components · data ${D.built.slice(0, 10)} · source: star-citizen.wiki`;

// boot from share link or default ship
const hp = new URLSearchParams(location.hash.slice(1));
const start = D.ships.find(s => s.slug === hp.get('ship')) || D.ships.find(s => /^Aegis Gladius$/.test(s.full)) || D.ships[0];
const o0 = {};
(hp.get('o') || '').split(',').filter(Boolean).forEach(x => { const [p, id] = x.split('~'); if (id === 'none' || ITEMS.has(id)) o0[p] = id; });
setShip(start, o0);
