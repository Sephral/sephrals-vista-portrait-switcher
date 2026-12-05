/**
 * The look designer: Ember's own Token Maker, opened on a copy of a look instead of the character. Everything Ember's
 * maker offers can be changed (ancestry body, build, stance, every part, colors, offsets), and its save button stores
 * the result as a look of the character. Nothing on the character changes until the look is put on.
 */

import {MODULE_ID} from "./config.mjs";
import {cleanName, freeName, lookConfig} from "./looks-data.mjs";
import {
  addLook, applyLook, canDesign, currentLookConfig, dynamicTokenClass, getLooks, tokenMakerClass, updateLook
} from "./looks.mjs";
import {tipUsed} from "./tips.mjs";
import {countFeature} from "./usage.mjs";

/** The designer class, built once Ember's Token Maker class is known. */
let LookMaker = null;

/** The window id of Ember's Token Maker, which its styles depend on. */
const MAKER_ID = "ember-token-maker";

/**
 * The designer class: a subclass of Ember's Token Maker whose save button stores a look.
 * @returns {Function|null}
 */
function lookMakerClass() {
  if ( LookMaker ) return LookMaker;
  const Base = tokenMakerClass();
  if ( !Base ) return null;
  LookMaker = class LookMaker extends Base {
    /**
     * @param {object} options
     * @param {Actor} options.actor                       The character the look belongs to
     * @param {string|null} [options.lookId]               The look being changed, or null for a new one
     * @param {Token|TokenDocument|Actor} [options.target] Where "put it on" applies (a token or the character)
     */
    constructor({actor, lookId=null, target=null, ...options}={}) {
      super(options);
      this.actor = actor;
      this.lookId = lookId;
      this.target = target ?? actor;
    }

    /** @inheritDoc */
    static DEFAULT_OPTIONS = {
      classes: ["svps-look-maker"],
      // Ember's maker has a fixed size, the designer can be made shorter on small screens (the layer list scrolls)
      window: {icon: "fa-solid fa-shirt", resizable: true},
      actions: {save: LookMaker.#onSaveLook}
    };

    /** @override */
    get title() {
      const look = this.lookId ? getLooks(this.actor).find(l => l.id === this.lookId) : null;
      return look ? _loc("SVPS.Looks.MakerEdit", {look: look.name, name: this.actor.name})
        : _loc("SVPS.Looks.MakerNew", {name: this.actor.name});
    }

    /** @inheritDoc */
    async _onRender(context, options) {
      await super._onRender?.(context, options);
      const save = this.element?.querySelector('[data-action="save"]');
      if ( save ) {
        save.dataset.tooltip = _loc("SVPS.Looks.SaveLook");
        save.setAttribute("aria-label", _loc("SVPS.Looks.SaveLook"));
        save.classList.add("svps-save-look");
      }
    }

    /**
     * Store the designed look: ask for its name and whether to put it on right away.
     * @this {LookMaker}
     */
    static async #onSaveLook() {
      if ( !canDesign(this.actor) ) return ui.notifications.warn(_loc("SVPS.Looks.NoPermission", {name: this.actor.name}));
      const config = lookConfig(this.token.toJSON());
      if ( !config ) return;
      const looks = getLooks(this.actor);
      const existing = this.lookId ? looks.find(l => l.id === this.lookId) : null;
      const answer = await askLookName({
        name: existing?.name ?? freeName(looks, _loc("SVPS.Looks.DefaultName")),
        wear: !existing,
        existing: !!existing
      });
      if ( !answer ) return;
      const look = (existing && !answer.asNew) ? await updateLook(this.actor, existing.id, {name: answer.name, config})
        : await addLook(this.actor, {name: answer.name, config});
      if ( !look ) return;
      this.lookId = look.id;
      countFeature(MODULE_ID, "lookDesigned");
      tipUsed(MODULE_ID, "lookDesigned");
      ui.notifications.info(_loc("SVPS.Looks.Saved", {look: look.name, name: this.actor.name}));
      if ( answer.wear ) await applyLook(this.target, look.id);
      await this.close();
    }
  };
  return LookMaker;
}

/* -------------------------------------------- */

/**
 * Ask for the name of a look and whether to put it on now. A saved look that was changed is overwritten, or kept and
 * the change saved as a new look.
 * @param {{name: string, wear: boolean, existing: boolean}} defaults
 * @returns {Promise<{name: string, wear: boolean, asNew: boolean}|null>}
 */
async function askLookName({name, wear, existing}) {
  const escape = foundry.utils.escapeHTML;
  const content = `<div class="svps-look-name-dialog">
    <div class="form-group"><label>${escape(_loc("SVPS.Looks.Name"))}</label>
      <div class="form-fields"><input type="text" name="name" value="${escape(name)}" maxlength="60" autofocus></div></div>
    <label class="checkbox"><input type="checkbox" name="wear"${wear ? " checked" : ""}> ${escape(_loc("SVPS.Looks.WearNow"))}</label>
  </div>`;
  const read = asNew => (event, button) => ({name: cleanName(button.form.elements.name.value),
    wear: button.form.elements.wear.checked, asNew});
  const buttons = existing ? [
    {action: "overwrite", label: _loc("SVPS.Looks.Overwrite"), icon: "fa-solid fa-floppy-disk", default: true, callback: read(false)},
    {action: "asNew", label: _loc("SVPS.Looks.SaveAsNew"), icon: "fa-solid fa-copy", callback: read(true)}
  ] : [
    {action: "ok", label: _loc("SVPS.Looks.SaveLook"), icon: "fa-solid fa-floppy-disk", default: true, callback: read(true)}
  ];
  const result = await foundry.applications.api.DialogV2.wait({
    window: {title: _loc("SVPS.Looks.SaveLook"), icon: "fa-solid fa-shirt"},
    content,
    buttons,
    rejectClose: false
  });
  if ( !result || (typeof result !== "object") ) return null;
  return {name: result.name || name, wear: result.wear, asNew: result.asNew};
}

/* -------------------------------------------- */

/**
 * Open the designer for a new look (based on what the character shows now) or for a saved look.
 * @param {Actor} actor
 * @param {object} [options]
 * @param {string|null} [options.lookId]                 Change this saved look
 * @param {Token|TokenDocument|Actor|null} [options.target] The token the look should go on, if not the character
 * @returns {Promise<foundry.applications.api.ApplicationV2|null>}
 */
export async function openLookMaker(actor, {lookId=null, target=null}={}) {
  const Maker = lookMakerClass();
  const DT = dynamicTokenClass();
  if ( !Maker || !DT || !actor ) {
    ui.notifications.warn(_loc("SVPS.Looks.Unsupported"));
    return null;
  }
  if ( !canDesign(actor) ) {
    ui.notifications.warn(_loc("SVPS.Looks.NoPermission", {name: actor.name}));
    return null;
  }
  const look = lookId ? getLooks(actor).find(l => l.id === lookId) : null;
  const config = look?.config ?? currentLookConfig(target ?? actor);
  // The character's prototype token as the document: Ember then offers the same bodies, randomization rules and window
  // buttons as in its own maker. Ember writes to it only on its own save, which the designer replaces.
  const document = actor.prototypeToken;
  let token;
  try {
    token = DT.create({...foundry.utils.deepClone(config ?? {}), document});
  } catch(err) {
    console.warn(`${MODULE_ID} | Could not prepare the look for the designer`, err);
    token = DT.create({document});
  }
  // Ember styles its maker by the window id, so the designer takes that id. Only one maker can be open at a time.
  await foundry.applications.instances.get(MAKER_ID)?.close();
  // Ember's maker is 760 pixels high; on a shorter screen the designer starts as high as the screen allows
  const height = Math.min(760, Math.max(420, window.innerHeight - 40));
  const app = new Maker({actor, lookId: look?.id ?? null, target, token, id: MAKER_ID, position: {height}});
  await app.render({force: true});
  return app;
}
