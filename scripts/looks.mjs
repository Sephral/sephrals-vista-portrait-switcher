/**
 * Looks of animated characters: the bridge to Ember's dynamic tokens. Ember builds its animated tokens from a stored
 * configuration (ancestry template, build, stance, a part per layer and colors). A look keeps such a configuration;
 * putting it on writes it back through Ember's own API, so Ember redraws the token, the portrait it shows in the sheet
 * and the snapshot it keeps for the actor.
 */

import {MODULE_ID, makeId, setting} from "./config.mjs";
import {
  cleanName, findLook, freeName, lookConfig, lookOf, moveLook, normalizeLook, normalizeLooks, placeLook
} from "./looks-data.mjs";
import {tipUsed} from "./tips.mjs";
import {countFeature} from "./usage.mjs";
import {galleryActor} from "./vista.mjs";

/** The size of the small picture kept with every look (pixels, longest side). */
const THUMB_SIZE = 128;

/**
 * Ember's dynamic token class, if Ember is active and offers it.
 * @returns {typeof PIXI.Container|null}
 */
export function dynamicTokenClass() {
  if ( !game.modules.get("ember")?.active ) return null;
  return globalThis.ember?.api?.canvas?.EmberDynamicToken ?? null;
}

/**
 * Ember's Token Maker application class, if available.
 * @returns {Function|null}
 */
export function tokenMakerClass() {
  if ( !game.modules.get("ember")?.active ) return null;
  return globalThis.ember?.api?.applications?.EmberDynamicTokenConfig ?? null;
}

/**
 * Can this world use looks? Problems name the Ember API that is missing.
 * @returns {{ok: boolean, problems: string[]}}
 */
export function lookSupport() {
  const problems = [];
  if ( !game.modules.get("ember")?.active ) problems.push("ember");
  const DT = globalThis.ember?.api?.canvas?.EmberDynamicToken;
  for ( const fn of ["create", "fromDocument", "hasDynamicToken"] ) {
    if ( typeof DT?.[fn] !== "function" ) problems.push(`EmberDynamicToken.${fn}`);
  }
  if ( typeof DT?.prototype?.toJSON !== "function" ) problems.push("EmberDynamicToken#toJSON");
  if ( typeof DT?.prototype?.save !== "function" ) problems.push("EmberDynamicToken#save");
  if ( !globalThis.ember?.api?.applications?.EmberDynamicTokenConfig ) problems.push("EmberDynamicTokenConfig");
  return {ok: !problems.length, problems};
}

/* -------------------------------------------- */
/*  Permissions                                 */
/* -------------------------------------------- */

/**
 * May the current user put a look on this actor?
 * @param {Actor|null} actor
 * @returns {boolean}
 */
export function canWear(actor) {
  if ( !actor || actor.pack ) return false;
  if ( game.user.isGM ) return true;
  return actor.isOwner && !!setting("playerLooks");
}

/**
 * May the current user design, save and change the looks of this actor?
 * @param {Actor|null} actor
 * @returns {boolean}
 */
export function canDesign(actor) {
  if ( !actor || actor.pack ) return false;
  if ( game.user.isGM ) return true;
  return actor.isOwner && !!setting("playerDesign");
}

/* -------------------------------------------- */
/*  Targets                                     */
/* -------------------------------------------- */

/**
 * Does this token or actor show an animated dynamic token of Ember?
 * @param {Token|TokenDocument|Actor|null} target
 * @returns {boolean}
 */
export function isAnimated(target) {
  const DT = dynamicTokenClass();
  if ( !DT || !target ) return false;
  if ( target instanceof foundry.canvas.placeables.Token ) target = target.document;
  if ( target instanceof foundry.documents.Actor ) target = target.isToken ? target.token : target.prototypeToken;
  try {
    if ( DT.isDynamicTokenDisabled?.(target) ) return false;
    return DT.hasDynamicToken(target);
  } catch {
    const flags = target?.flags?.ember;
    return !!(flags?.dynamicToken || flags?.randomToken);
  }
}

/**
 * The document a look is read from and written to: an unlinked token keeps its own look, otherwise the actor's
 * prototype token holds it.
 * @param {Token|TokenDocument|Actor} target
 * @returns {TokenDocument|foundry.data.PrototypeToken|null}
 */
function lookDocument(target) {
  if ( target instanceof foundry.canvas.placeables.Token ) target = target.document;
  if ( target instanceof foundry.documents.TokenDocument ) return target.actorLink ? (target.baseActor?.prototypeToken ?? null) : target;
  if ( target instanceof foundry.documents.Actor ) return target.isToken ? target.token : target.prototypeToken;
  return null;
}

/**
 * Is the target an unlinked token, which carries a look of its own?
 * @param {Token|TokenDocument|Actor} target
 * @returns {boolean}
 */
function isOwnLook(target) {
  if ( target instanceof foundry.canvas.placeables.Token ) target = target.document;
  if ( target instanceof foundry.documents.Actor ) return !!target.isToken;
  return (target instanceof foundry.documents.TokenDocument) && !target.actorLink;
}

/**
 * The look configuration a token or actor shows right now.
 * @param {Token|TokenDocument|Actor} target
 * @returns {object|null}
 */
export function currentLookConfig(target) {
  const DT = dynamicTokenClass();
  const document = lookDocument(target);
  if ( !DT || !document ) return null;
  try {
    return lookConfig(DT.fromDocument(document).toJSON());
  } catch(err) {
    console.warn(`${MODULE_ID} | Could not read the current look`, err);
    return lookConfig(foundry.utils.deepClone(document.flags?.ember?.dynamicToken ?? null));
  }
}

/* -------------------------------------------- */
/*  Stored looks                                */
/* -------------------------------------------- */

/**
 * The looks of an actor.
 * @param {Actor|null} actor
 * @returns {import("./looks-data.mjs").CharacterLook[]}
 */
export function getLooks(actor) {
  return normalizeLooks(actor?.flags?.[MODULE_ID]?.looks ?? [], makeId);
}

/**
 * Store the looks of an actor.
 * @param {Actor} actor
 * @param {object[]} looks
 * @returns {Promise<import("./looks-data.mjs").CharacterLook[]>}
 */
export async function saveLooks(actor, looks) {
  const normalized = normalizeLooks(looks, makeId);
  await actor.update({[`flags.${MODULE_ID}.looks`]: normalized});
  return normalized;
}

/**
 * The look a token or actor wears right now, if it is one of the saved ones.
 * @param {Token|TokenDocument|Actor} target
 * @returns {import("./looks-data.mjs").CharacterLook|null}
 */
export function lookState(target) {
  const actor = galleryActor(target);
  return lookOf(getLooks(actor), currentLookConfig(target));
}

/**
 * A small picture of a look as a data URL, or "" when it cannot be drawn (no canvas yet, for example).
 * @param {object} config
 * @returns {Promise<string>}
 */
export async function makeThumbnail(config) {
  const DT = dynamicTokenClass();
  if ( !DT || !canvas?.ready ) return "";
  let token = null;
  try {
    token = DT.create(foundry.utils.deepClone(config));
    const data = await token.exportBase64({size: THUMB_SIZE, light: DT.SNAPSHOT_LIGHT});
    return (typeof data === "string") && data.startsWith("data:image/") ? data : "";
  } catch(err) {
    console.warn(`${MODULE_ID} | Could not draw the picture of a look`, err);
    return "";
  } finally {
    try { token?.destroy?.({children: true}); } catch { /* already gone */ }
  }
}

/**
 * Save a look on an actor.
 * @param {Actor} actor
 * @param {{name: string, config: object, thumb?: string}} data
 * @returns {Promise<import("./looks-data.mjs").CharacterLook>}
 */
export async function addLook(actor, {name, config, thumb}={}) {
  const looks = getLooks(actor);
  const look = normalizeLook({id: makeId(), name: freeName(looks, cleanName(name) || _loc("SVPS.Looks.DefaultName")),
    config, thumb: thumb ?? await makeThumbnail(config), created: Date.now()}, makeId);
  if ( !look ) throw new Error("A look needs a dynamic token configuration");
  await saveLooks(actor, [...looks, look]);
  countFeature(MODULE_ID, "lookSaved");
  tipUsed(MODULE_ID, "lookSaved");
  return look;
}

/**
 * Change a saved look: its name, its configuration or both. A new configuration gets a new picture.
 * @param {Actor} actor
 * @param {string} id
 * @param {{name?: string, config?: object, thumb?: string}} changes
 * @returns {Promise<import("./looks-data.mjs").CharacterLook|null>}
 */
export async function updateLook(actor, id, changes={}) {
  const looks = getLooks(actor);
  const look = looks.find(l => l.id === id);
  if ( !look ) return null;
  if ( changes.name !== undefined ) {
    const others = looks.filter(l => l.id !== id);
    look.name = freeName(others, cleanName(changes.name) || look.name);
  }
  if ( changes.config ) {
    const config = lookConfig(changes.config);
    if ( config ) {
      look.config = config;
      look.thumb = changes.thumb ?? await makeThumbnail(config);
    }
  }
  await saveLooks(actor, looks);
  return look;
}

/**
 * Remove a saved look.
 * @param {Actor} actor
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function removeLook(actor, id) {
  await saveLooks(actor, getLooks(actor).filter(l => l.id !== id));
}

/**
 * Move a saved look one place up (-1) or down (+1).
 * @param {Actor} actor
 * @param {string} id
 * @param {number} step
 * @returns {Promise<void>}
 */
export async function shiftLook(actor, id, step) {
  await saveLooks(actor, moveLook(getLooks(actor), id, step));
}

/**
 * Move a look in front of another one (dragging a card in the looks window).
 * @param {Actor} actor
 * @param {string} id
 * @param {string|null} beforeId   null puts it at the end
 */
export async function placeLookBefore(actor, id, beforeId) {
  await saveLooks(actor, placeLook(getLooks(actor), id, beforeId));
}

/**
 * Save the look a token or actor shows right now.
 * @param {Token|TokenDocument|Actor} target
 * @param {string} [name]
 * @returns {Promise<import("./looks-data.mjs").CharacterLook|null>}
 */
export async function saveCurrentLook(target, name) {
  const actor = galleryActor(target);
  const config = currentLookConfig(target);
  if ( !actor || !config ) return null;
  return addLook(actor, {name, config});
}

/* -------------------------------------------- */
/*  Putting a look on                           */
/* -------------------------------------------- */

/**
 * The documents a look reaches: an unlinked token only itself; a linked token or an actor the prototype token and
 * every linked token of the actor (on every scene, or on the viewed scene only when the GM set it so).
 * @param {Token|TokenDocument|Actor} target
 * @returns {{actor: Actor|null, documents: (TokenDocument|foundry.data.PrototypeToken)[]}}
 */
export function lookTargets(target) {
  const actor = galleryActor(target);
  if ( !actor ) return {actor: null, documents: []};
  if ( isOwnLook(target) ) return {actor, documents: [lookDocument(target)].filter(Boolean)};
  const documents = [actor.prototypeToken];
  const scenes = setting("applyTo") === "scene" ? [canvas?.scene].filter(Boolean) : game.scenes.contents;
  for ( const scene of scenes ) {
    for ( const token of scene.tokens ) {
      if ( token.actorLink && (token.actorId === actor.id) ) documents.push(token);
    }
  }
  return {actor, documents};
}

/**
 * Put a look on a token or character.
 * @param {Token|TokenDocument|Actor} target
 * @param {string|number} ref           Id, name or number of the look
 * @param {object} [options]
 * @param {boolean} [options.notify=true]
 * @returns {Promise<import("./looks-data.mjs").CharacterLook|null>}
 */
export async function applyLook(target, ref, {notify=true}={}) {
  const DT = dynamicTokenClass();
  const actor = galleryActor(target);
  if ( !DT || !actor ) return null;
  if ( !canWear(actor) ) {
    if ( notify ) ui.notifications.warn(_loc("SVPS.Looks.NoPermission", {name: actor.name}));
    return null;
  }
  const look = findLook(getLooks(actor), ref);
  if ( !look ) {
    if ( notify ) ui.notifications.warn(_loc("SVPS.Looks.Unknown", {look: String(ref), name: actor.name}));
    return null;
  }
  const {documents} = lookTargets(target);
  let failed = 0;
  for ( const document of documents ) {
    if ( (document instanceof foundry.documents.TokenDocument) && !document.canUserModify(game.user, "update") ) {
      failed++;
      continue;
    }
    try {
      await DT.create({...foundry.utils.deepClone(look.config), document}).save();
    } catch(err) {
      failed++;
      console.warn(`${MODULE_ID} | Could not put the look on ${document.name ?? actor.name}`, err);
    }
  }
  if ( failed && notify ) ui.notifications.warn(_loc("SVPS.Looks.SomeFailed", {count: failed, name: actor.name}));
  countFeature(MODULE_ID, "lookSwitch");
  return look;
}

/**
 * Put on the next (+1) or previous (-1) look.
 * @param {Token|TokenDocument|Actor} target
 * @param {number} step
 * @returns {Promise<import("./looks-data.mjs").CharacterLook|null>}
 */
export async function stepLook(target, step) {
  const actor = galleryActor(target);
  const looks = getLooks(actor);
  if ( !looks.length ) return null;
  const current = lookState(target);
  const next = current ? looks[(looks.indexOf(looks.find(l => l.id === current.id)) + step + looks.length) % looks.length]
    : (step < 0 ? looks.at(-1) : looks[0]);
  return applyLook(target, next.id);
}
