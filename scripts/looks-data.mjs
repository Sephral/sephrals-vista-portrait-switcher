/**
 * Looks of animated characters: pure helpers for the list of looks an actor keeps. A look is a complete configuration of
 * Ember's dynamic token (ancestry template, build, stance, every layer with its part, offsets and colors), so a look can
 * change everything from the face to the boots. No Foundry or Ember calls here, so the unit tests can run them.
 */

/** The keys of a dynamic token configuration a look keeps. */
const CONFIG_KEYS = ["formatVersion", "templateId", "build", "stance", "layers", "colors", "animation", "seed"];

/** The longest name a look may have. */
export const MAX_NAME = 60;

/**
 * @typedef CharacterLook
 * @property {string} id
 * @property {string} name
 * @property {object} config      The dynamic token configuration
 * @property {string} thumb       A small picture of the look as a data URL, or ""
 * @property {number} created     When the look was saved
 */

/**
 * A clean copy of a dynamic token configuration, or null if it is none.
 * @param {*} config
 * @returns {object|null}
 */
export function lookConfig(config) {
  if ( !config || (typeof config !== "object") ) return null;
  if ( (typeof config.templateId !== "string") || !config.templateId ) return null;
  const clean = {};
  for ( const key of CONFIG_KEYS ) {
    if ( config[key] === undefined || config[key] === null ) continue;
    clean[key] = structuredClone(config[key]);
  }
  if ( !clean.layers || (typeof clean.layers !== "object") ) clean.layers = {};
  if ( !clean.colors || (typeof clean.colors !== "object") ) clean.colors = {};
  return clean;
}

/**
 * A trimmed name of sensible length.
 * @param {*} name
 * @returns {string}
 */
export function cleanName(name) {
  return String(name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
}

/**
 * Bring stored look data into shape, or null if it holds no usable configuration.
 * @param {object} data
 * @param {() => string} makeId
 * @returns {CharacterLook|null}
 */
export function normalizeLook(data, makeId) {
  if ( !data || (typeof data !== "object") ) return null;
  const config = lookConfig(data.config);
  if ( !config ) return null;
  const thumb = (typeof data.thumb === "string") && data.thumb.startsWith("data:image/") ? data.thumb : "";
  return {
    id: (typeof data.id === "string") && data.id ? data.id : makeId(),
    name: cleanName(data.name) || "?",
    config,
    thumb,
    created: Number.isFinite(data.created) ? data.created : 0
  };
}

/**
 * The usable looks of a stored list, every id once.
 * @param {*} list
 * @param {() => string} makeId
 * @returns {CharacterLook[]}
 */
export function normalizeLooks(list, makeId) {
  const looks = [];
  const ids = new Set();
  for ( const data of Array.isArray(list) ? list : [] ) {
    const look = normalizeLook(data, makeId);
    if ( !look ) continue;
    if ( ids.has(look.id) ) look.id = makeId();
    ids.add(look.id);
    looks.push(look);
  }
  return looks;
}

/**
 * Find a look by its id, its name (case does not matter) or its number in the list (1 is the first).
 * @param {CharacterLook[]} looks
 * @param {string|number|null} ref
 * @returns {CharacterLook|null}
 */
export function findLook(looks, ref) {
  if ( (ref === null) || (ref === undefined) || (ref === "") ) return null;
  const byId = looks.find(l => l.id === ref);
  if ( byId ) return byId;
  if ( (typeof ref === "number") || /^\d+$/.test(String(ref)) ) {
    const index = Number(ref) - 1;
    if ( looks[index] ) return looks[index];
  }
  const name = cleanName(ref).toLocaleLowerCase();
  return looks.find(l => l.name.toLocaleLowerCase() === name) ?? null;
}

/**
 * The look after (+1) or before (-1) the current one, going round.
 * @param {CharacterLook[]} looks
 * @param {string|null} currentId
 * @param {number} step
 * @returns {CharacterLook|null}
 */
export function cycleLook(looks, currentId, step) {
  if ( !looks.length ) return null;
  const index = looks.findIndex(l => l.id === currentId);
  if ( index < 0 ) return step < 0 ? looks.at(-1) : looks[0];
  return looks[(index + step + looks.length) % looks.length];
}

/**
 * A name that is not taken yet: the base name, else the base name with the next free number.
 * @param {CharacterLook[]} looks
 * @param {string} base
 * @returns {string}
 */
export function freeName(looks, base) {
  const taken = new Set(looks.map(l => l.name.toLocaleLowerCase()));
  const name = cleanName(base) || "Look";
  if ( !taken.has(name.toLocaleLowerCase()) ) return name;
  for ( let n = 2; n < 1000; n++ ) {
    const candidate = cleanName(`${name} ${n}`);
    if ( !taken.has(candidate.toLocaleLowerCase()) ) return candidate;
  }
  return name;
}

/**
 * Move a look one place up (-1) or down (+1).
 * @param {CharacterLook[]} looks
 * @param {string} id
 * @param {number} step
 * @returns {CharacterLook[]}   A new list
 */
export function moveLook(looks, id, step) {
  const list = [...looks];
  const index = list.findIndex(l => l.id === id);
  const target = index + step;
  if ( (index < 0) || (target < 0) || (target >= list.length) ) return list;
  [list[index], list[target]] = [list[target], list[index]];
  return list;
}

/**
 * Move a look in front of another one, as dragging a card does.
 * @param {CharacterLook[]} looks
 * @param {string} id
 * @param {string|null} beforeId   The look it lands in front of, or null for the end
 * @returns {CharacterLook[]}   A new list
 */
export function placeLook(looks, id, beforeId) {
  const look = looks.find(l => l.id === id);
  if ( !look || (id === beforeId) ) return [...looks];
  const list = looks.filter(l => l.id !== id);
  const index = beforeId ? list.findIndex(l => l.id === beforeId) : -1;
  if ( index < 0 ) list.push(look);
  else list.splice(index, 0, look);
  return list;
}

/**
 * How many columns a palette of the token HUD uses: up to four in one row, more for big galleries so that fewer rows
 * have to fit on the screen (36 portraits make six rows of six instead of nine rows of four).
 * @param {number} count
 * @returns {number}
 */
export function paletteColumns(count) {
  if ( !(count > 0) ) return 1;
  if ( count <= 4 ) return count;
  return Math.min(6, Math.max(4, Math.ceil(Math.sqrt(count))));
}

/**
 * Do two configurations show the same look? Compares template, build, stance, parts, offsets, angles and colors.
 * @param {object|null} a
 * @param {object|null} b
 * @returns {boolean}
 */
export function sameLook(a, b) {
  const ca = lookConfig(a);
  const cb = lookConfig(b);
  if ( !ca || !cb ) return false;
  const key = c => JSON.stringify({
    templateId: c.templateId, build: c.build ?? "standard", stance: c.stance ?? "action",
    layers: Object.fromEntries(Object.entries(c.layers).filter(([, l]) => l?.partId).sort(([x], [y]) => x.localeCompare(y))
      .map(([id, l]) => [id, {partId: l.partId, x: l.offset?.x ?? 0, y: l.offset?.y ?? 0, angle: l.angle ?? 0}])),
    colors: Object.fromEntries(Object.entries(c.colors).sort(([x], [y]) => x.localeCompare(y)))
  });
  return key(ca) === key(cb);
}

/**
 * Find the look a configuration shows, if any.
 * @param {CharacterLook[]} looks
 * @param {object|null} config
 * @returns {CharacterLook|null}
 */
export function lookOf(looks, config) {
  if ( !config ) return null;
  return looks.find(l => sameLook(l.config, config)) ?? null;
}
