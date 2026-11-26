// Downloads ships + ship components from the Star Citizen Wiki API and writes a slim data/data.js
// that the static app loads (works from file:// with no server).
// Usage: node tools/fetch-data.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

const API = 'https://api.star-citizen.wiki/api';
const ITEM_TYPES = ['WeaponGun', 'Shield', 'PowerPlant', 'Cooler', 'QuantumDrive', 'Missile', 'Radar', 'MissileLauncher', 'Turret'];

async function getJson(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(res => setTimeout(res, 1500 * i));
    }
  }
}

async function getAll(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const j = await getJson(`${API}${path}${sep}page%5Bsize%5D=100&page%5Bnumber%5D=${page}`);
    out.push(...j.data);
    process.stdout.write(`\r${path} ${out.length}/${j.meta?.total ?? '?'}   `);
    if (!j.meta || page >= j.meta.last_page) break;
  }
  console.log();
  return out;
}

const img = images => images?.[0]?.thumbnail_url || images?.[0]?.original_url || null;
const r1 = n => (n == null ? null : Math.round(n * 100) / 100);

function slimItem(i) {
  const rn = i.resource_network || {};
  const o = {
    id: i.uuid, name: i.name, cls: i.class_name, type: i.type, sub: i.sub_type, size: i.size,
    grade: i.grade, iclass: i.class, mfr: i.manufacturer?.name !== 'Unknown' ? i.manufacturer?.name : i.manufacturer_description,
    img: img(i.images), mass: i.mass, hp: i.durability?.health ?? null,
    pwr: rn.usage?.power?.max ?? null, cool: rn.usage?.coolant?.max ?? null,
    pwrGen: rn.generation?.power ?? null, coolGen: i.cooler?.coolant_segment_generation ?? rn.generation?.coolant ?? null,
    em: i.emission?.em_max ?? null, ir: i.emission?.ir ?? null,
    // UEX community-reported shop prices (aUEC), cheapest first
    buy: (i.uex_prices?.purchase || []).filter(p => p.price_buy > 0).map(p => ({ p: p.price_buy, shop: p.terminal_name, loc: p.starmap_location?.name, sys: p.starmap_location?.star_system_name })).sort((a, b) => a.p - b.p),
  };
  const w = i.vehicle_weapon;
  if (w) {
    const m = w.modes?.[0] || {};
    o.w = {
      kind: w.type, dps: m.damage_per_second ?? null, alpha: w.damage_per_shot, rpm: w.rpm ?? m.rpm, range: w.range,
      speed: i.ammunition?.speed ?? null, ammo: w.capacity, dmg: Object.fromEntries((w.damages || []).map(d => [d.name, r1(d.damage)])),
      heat: m.heat_per_shot ?? null, regen: w.regeneration ?? null,
    };
  }
  if (i.shield) o.sh = { hp: i.shield.max_health, regen: i.shield.regen_rate, delay: i.shield.regen_delay?.damage, down: i.shield.regen_delay?.downed,
    abs: Object.fromEntries(Object.entries(i.shield.absorption || {}).map(([k, v]) => [k, v.max])) };
  if (i.quantum_drive) { const q = i.quantum_drive; o.qd = { speed: q.standard_jump?.drive_speed, spool: q.standard_jump?.spool_up_time, cd: q.standard_jump?.cooldown_time, fuel: q.quantum_fuel_requirement }; }
  if (i.missile) { const m = i.missile; o.ms = { signal: m.signal_type, lock: m.lock_time, range: m.lock_range_max, speed: m.speed,
    dmg: m.damage_total ?? null }; }
  return o;
}

const SLOT_TYPES = new Set(['Turret', 'WeaponGun', 'MissileLauncher', 'Missile', 'PowerPlant', 'Cooler', 'Shield', 'QuantumDrive', 'Radar']);
// keep only loadout-relevant ports (or ports that contain them, e.g. a turret seat holding guns)
function slimPorts(ps) {
  return (ps || []).map(slimPort).filter(p => SLOT_TYPES.has(p.t) || p.ports.length);
}
function slimPort(p) {
  const e = p.equipped_item;
  return {
    n: p.name, t: p.type, st: p.sub_type, min: p.sizes?.min, max: p.sizes?.max, ed: p.editable,
    ct: (p.compatible_types || []).map(c => c.type), item: e?.uuid || p.equipped_item_uuid || null, iname: e?.name || null,
    ports: slimPorts(p.ports),
  };
}

function slimShip(v) {
  return {
    id: v.uuid, name: v.name, full: v.game_name, slug: v.slug, mfr: v.manufacturer?.name, mcode: v.manufacturer?.code,
    role: v.role, career: v.career, size: v.size, img: img(v.images), crew: v.crew?.max, cargo: v.cargo_capacity,
    hp: v.health, mass: v.mass_total, speed: v.speed, agility: v.agility, fuel: v.fuel?.capacity, qfuel: v.quantum?.quantum_fuel_capacity,
    emission: v.emission, armor: v.armor ? { hp: v.armor.health, dmg: v.armor.damage_multiplier, sig: v.armor.signal_multiplier } : null,
    power: v.power, cooling: v.cooling, signature: v.signature, weaponry: v.weaponry, shieldHp: v.shield_hp,
    shieldFace: v.shield_face_type, msrp: v.msrp, desc: v.description?.en_EN ?? (typeof v.description === 'string' ? v.description : null),
    ports: slimPorts(v.ports),
  };
}

const list = (await getAll('/vehicles')).filter(v => v.is_spaceship && !/display|_test|unmanned|template|_pu_ai|_ai_/i.test(v.class_name));
// list endpoint omits nested ports (guns inside gimbals, missiles in racks), so pull each ship's detail
const ships = [];
for (let i = 0; i < list.length; i += 6) {
  const batch = await Promise.all(list.slice(i, i + 6).map(v => getJson(`${API}/vehicles/${v.slug}`).then(j => j.data).catch(() => v)));
  ships.push(...batch);
  process.stdout.write(`ship details ${ships.length}/${list.length}   `);
}
console.log();
const items = [];
for (const t of ITEM_TYPES) items.push(...(await getAll(`/items?filter%5Btype%5D=${t}`)));

const data = { built: new Date().toISOString(), ships: ships.map(slimShip).sort((a, b) => a.full.localeCompare(b.full)), items: items.map(slimItem) };
mkdirSync('data', { recursive: true });
writeFileSync('data/data.js', 'window.SC_DATA=' + JSON.stringify(data) + ';\n');
console.log(`ships=${data.ships.length} items=${data.items.length}`);
