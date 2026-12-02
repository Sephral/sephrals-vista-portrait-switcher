/**
 * The looks window of a character: every saved look as a picture, one click puts it on. What the character wears without
 * being saved shows first, with a save button. Those who may design (the GM, players for their own characters if
 * allowed) open a look in the designer with the brush, find everything else in the card menu (right click or ⋮), drag
 * cards to sort them and double click a name to rename it.
 */

import {MODULE_ID, TEMPLATES, addSettingsGear} from "./config.mjs";
import {cleanName, freeName} from "./looks-data.mjs";
import {openLookMaker} from "./look-maker.mjs";
import {
  addLook, applyLook, canDesign, canWear, currentLookConfig, getLooks, isAnimated, lookState, lookSupport, makeThumbnail,
  placeLookBefore, removeLook, saveCurrentLook, shiftLook, updateLook
} from "./looks.mjs";
import {countFeature} from "./usage.mjs";
import {galleryActor} from "./vista.mjs";

const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api;

/**
 * Open the looks window of a character or token, or bring an open one to the front.
 * @param {Token|TokenDocument|Actor} target   A token keeps its own look when it is unlinked
 * @returns {CharacterLooks|null}
 */
export function openLooks(target) {
  const actor = galleryActor(target);
  if ( !actor ) return null;
  if ( !canWear(actor) && !canDesign(actor) ) {
    ui.notifications.warn(_loc("SVPS.Looks.NoPermission", {name: actor.name}));
    return null;
  }
  countFeature(MODULE_ID, "looksOpened");
  const id = CharacterLooks.idFor(actor);
  const existing = foundry.applications.instances.get(id);
  if ( existing ) existing.target = target;
  const app = existing ?? new CharacterLooks({actor, target});
  app.render({force: true});
  return app;
}

/**
 * Re-render the open looks window of an actor.
 * @param {Actor} actor
 */
export function refreshLooks(actor) {
  const app = foundry.applications.instances.get(CharacterLooks.idFor(actor));
  if ( app?.rendered ) app.render();
}

/* -------------------------------------------- */

/**
 * The looks window of one character.
 */
export class CharacterLooks extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} options
   * @param {Actor} options.actor
   * @param {Token|TokenDocument|Actor} [options.target]
   */
  constructor({actor, target, ...options}={}) {
    super({id: CharacterLooks.idFor(actor), ...options});
    this.actor = actor;
    this.target = target ?? actor;
  }

  /**
   * The application id of an actor's looks window.
   * @param {Actor} actor
   * @returns {string}
   */
  static idFor(actor) {
    return `${MODULE_ID}-looks-${actor.id}`;
  }

  /** @inheritDoc */
  static DEFAULT_OPTIONS = {
    classes: ["svps-looks"],
    window: {icon: "fa-solid fa-shirt", resizable: true},
    position: {width: 640, height: "auto"},
    actions: {
      wear: CharacterLooks.#onWear,
      design: CharacterLooks.#onDesign,
      edit: CharacterLooks.#onEdit,
      saveCurrent: CharacterLooks.#onSaveCurrent,
      menu: CharacterLooks.#onMenu
    }
  };

  /** The picture of the unsaved current look, kept while the look does not change. */
  #unsavedThumb = {key: null, thumb: ""};

  /** The id of the card being dragged. */
  #dragId = null;

  /** @override */
  static PARTS = {
    looks: {template: `${TEMPLATES}/looks.hbs`, scrollable: [".svps-look-cards"]}
  };

  /** @override */
  get title() {
    return _loc("SVPS.Looks.Title", {name: this.actor.name});
  }

  /**
   * The token the window acts on, if it was opened for an unlinked token.
   * @returns {TokenDocument|null}
   */
  get ownToken() {
    let target = this.target;
    if ( target instanceof foundry.canvas.placeables.Token ) target = target.document;
    return (target instanceof foundry.documents.TokenDocument) && !target.actorLink ? target : null;
  }

  /* -------------------------------------------- */

  /** @override */
  async _prepareContext() {
    const actor = this.actor;
    const support = lookSupport();
    const looks = getLooks(actor);
    const current = support.ok ? lookState(this.target) : null;
    const token = this.ownToken;
    const animated = support.ok && isAnimated(this.target);
    let unsaved = null;
    if ( animated && !current ) {
      const config = currentLookConfig(this.target);
      if ( config ) unsaved = {thumb: await this.#thumbFor(config)};
    }
    return {
      actor: {name: actor.name, img: actor.img},
      supported: support.ok,
      animated,
      unsaved,
      footHint: canDesign(actor)
        ? _loc("SVPS.Looks.FootHintDesign", {menu: '<i class="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>'})
        : foundry.utils.escapeHTML(_loc("SVPS.Looks.FootHint")),
      wearable: canWear(actor),
      designable: canDesign(actor),
      forToken: token ? token.name : null,
      looks: looks.map((look, index) => ({
        id: look.id,
        name: look.name,
        thumb: look.thumb,
        index,
        first: index === 0,
        last: index === (looks.length - 1),
        active: current?.id === look.id
      }))
    };
  }

  /**
   * The picture of the current look, drawn once per configuration.
   * @param {object} config
   * @returns {Promise<string>}
   */
  async #thumbFor(config) {
    const key = JSON.stringify(config);
    if ( this.#unsavedThumb.key !== key ) this.#unsavedThumb = {key, thumb: await makeThumbnail(config)};
    return this.#unsavedThumb.thumb;
  }

  /* -------------------------------------------- */

  /** @inheritDoc */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.#createMenu();
    this.#markSized(this.position);
  }

  /** @inheritDoc */
  _onPosition(position) {
    super._onPosition(position);
    this.#markSized(position);
  }

  /**
   * Once the window has a height of its own (resized by hand), the cards fill it instead of fitting their looks.
   * @param {object} position
   */
  #markSized(position) {
    this.element?.classList.toggle("svps-sized", Number.isFinite(position?.height));
  }

  /** @inheritDoc */
  async _onRender(context, options) {
    await super._onRender(context, options);
    if ( !context.designable ) return;
    const cards = this.element.querySelector(".svps-look-cards");
    if ( !cards ) return;
    cards.addEventListener("dragstart", this.#onDragStart.bind(this));
    cards.addEventListener("dragover", this.#onDragOver.bind(this));
    cards.addEventListener("dragleave", this.#clearDropMarks.bind(this));
    cards.addEventListener("drop", this.#onDrop.bind(this));
    cards.addEventListener("dragend", this.#onDragEnd.bind(this));
    for ( const name of cards.querySelectorAll(".svps-look-card[data-look-id] .svps-look-name") ) {
      name.addEventListener("dblclick", this.#onRenameInline.bind(this));
    }
  }

  /**
   * The card menu: right click on a card, or its ⋮ button.
   */
  #createMenu() {
    const ContextMenu = foundry.applications.ux.ContextMenu.implementation;
    const design = () => canDesign(this.actor);
    const looks = () => getLooks(this.actor);
    new ContextMenu(this.element, ".svps-look-card[data-look-id]", [
      {label: "SVPS.Looks.WearShort", icon: "fa-solid fa-shirt",
        visible: li => canWear(this.actor) && !li.classList.contains("active"),
        onClick: (event, li) => this.#wear(li.dataset.lookId, li)},
      {label: "SVPS.Looks.Edit", icon: "fa-solid fa-paintbrush", visible: design,
        onClick: (event, li) => openLookMaker(this.actor, {lookId: li.dataset.lookId, target: this.target})},
      {label: "SVPS.Looks.UpdateFromCurrent", icon: "fa-solid fa-camera-rotate",
        visible: li => design() && !!currentLookConfig(this.target) && !li.classList.contains("active"),
        onClick: (event, li) => this.#updateFromCurrent(li.dataset.lookId)},
      {label: "SVPS.Looks.Rename", icon: "fa-solid fa-i-cursor", visible: design,
        onClick: (event, li) => this.#startRename(li.querySelector(".svps-look-name"))},
      {label: "SVPS.Looks.Duplicate", icon: "fa-solid fa-clone", visible: design,
        onClick: (event, li) => this.#duplicate(li.dataset.lookId)},
      {label: "SVPS.Gallery.MoveUp", icon: "fa-solid fa-arrow-left",
        visible: li => design() && (looks()[0]?.id !== li.dataset.lookId),
        onClick: (event, li) => shiftLook(this.actor, li.dataset.lookId, -1)},
      {label: "SVPS.Gallery.MoveDown", icon: "fa-solid fa-arrow-right",
        visible: li => design() && (looks().at(-1)?.id !== li.dataset.lookId),
        onClick: (event, li) => shiftLook(this.actor, li.dataset.lookId, 1)},
      {label: "SVPS.Looks.Remove", icon: "fa-solid fa-trash", visible: design,
        onClick: (event, li) => this.#remove(li.dataset.lookId)}
    ], {jQuery: false, fixed: true});
  }

  /* -------------------------------------------- */

  /** @inheritDoc */
  async _renderFrame(options) {
    const frame = await super._renderFrame(options);
    addSettingsGear(frame);
    return frame;
  }

  /* -------------------------------------------- */

  /**
   * The id of the look a clicked control belongs to.
   * @param {HTMLElement} target
   * @returns {string|null}
   */
  static #lookId(target) {
    return target.closest("[data-look-id]")?.dataset.lookId ?? null;
  }

  /**
   * Put a look on, with a spinner on its card while Ember draws the token again.
   * @param {string} id
   * @param {HTMLElement} [card]
   */
  async #wear(id, card) {
    card?.classList.add("busy");
    await applyLook(this.target, id);
    if ( this.rendered ) this.render();
  }

  /**
   * Put a look on.
   * @this {CharacterLooks}
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async #onWear(event, target) {
    const id = CharacterLooks.#lookId(target);
    if ( id ) await this.#wear(id, target.closest(".svps-look-card"));
  }

  /**
   * Open the card menu from its ⋮ button.
   * @this {CharacterLooks}
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static #onMenu(event, target) {
    event.stopPropagation();
    const card = target.closest(".svps-look-card");
    const rect = target.getBoundingClientRect();
    card?.dispatchEvent(new PointerEvent("contextmenu", {bubbles: true, cancelable: true, clientX: rect.left, clientY: rect.bottom}));
  }

  /**
   * Design a new look, starting from what the character shows now.
   * @this {CharacterLooks}
   */
  static async #onDesign() {
    await openLookMaker(this.actor, {target: this.target});
  }

  /**
   * Change a saved look in the designer.
   * @this {CharacterLooks}
   * @param {PointerEvent} event
   * @param {HTMLElement} target
   */
  static async #onEdit(event, target) {
    const id = CharacterLooks.#lookId(target);
    if ( id ) await openLookMaker(this.actor, {lookId: id, target: this.target});
  }

  /**
   * Save what the character shows now as a new look.
   * @this {CharacterLooks}
   */
  static async #onSaveCurrent() {
    const name = await askName(freeName(getLooks(this.actor), _loc("SVPS.Looks.DefaultName")), "SVPS.Looks.SaveLook");
    if ( name === null ) return;
    const look = await saveCurrentLook(this.target, name);
    if ( look ) ui.notifications.info(_loc("SVPS.Looks.Saved", {look: look.name, name: this.actor.name}));
    else ui.notifications.warn(_loc("SVPS.Looks.NotAnimated", {name: this.actor.name}));
  }

  /**
   * Replace a saved look by what the character shows now.
   * @param {string} id
   */
  async #updateFromCurrent(id) {
    const config = currentLookConfig(this.target);
    if ( id && config ) await updateLook(this.actor, id, {config});
  }

  /**
   * Copy a look, to change the copy in the designer.
   * @param {string} id
   */
  async #duplicate(id) {
    const look = getLooks(this.actor).find(l => l.id === id);
    if ( look ) await addLook(this.actor, {name: look.name, config: look.config, thumb: look.thumb});
  }

  /**
   * Remove a look (asks first).
   * @param {string} id
   */
  async #remove(id) {
    const look = getLooks(this.actor).find(l => l.id === id);
    if ( !look ) return;
    const yes = await foundry.applications.api.DialogV2.confirm({
      window: {title: _loc("SVPS.Looks.Remove")},
      content: `<p>${foundry.utils.escapeHTML(_loc("SVPS.Looks.RemoveConfirm", {look: look.name}))}</p>`,
      rejectClose: false
    });
    if ( yes ) await removeLook(this.actor, look.id);
  }

  /* -------------------------------------------- */
  /*  Rename in place                             */
  /* -------------------------------------------- */

  /** @param {MouseEvent} event */
  #onRenameInline(event) {
    event.preventDefault();
    this.#startRename(event.currentTarget);
  }

  /**
   * Turn the name of a card into a text field: Enter or leaving the field saves, Escape keeps the old name.
   * @param {HTMLElement|null} label
   */
  #startRename(label) {
    const card = label?.closest(".svps-look-card[data-look-id]");
    const look = getLooks(this.actor).find(l => l.id === card?.dataset.lookId);
    if ( !look || card.querySelector("input.svps-look-rename") ) return;
    game.tooltip.deactivate();
    const input = document.createElement("input");
    input.type = "text";
    input.className = "svps-look-rename";
    input.value = look.name;
    input.maxLength = 60;
    input.setAttribute("aria-label", _loc("SVPS.Looks.Rename"));
    label.replaceWith(input);
    card.draggable = false;
    input.focus();
    input.select();
    let done = false;
    const finish = async save => {
      if ( done ) return;
      done = true;
      const name = cleanName(input.value);
      if ( save && name && (name !== look.name) ) await updateLook(this.actor, look.id, {name});
      else this.render();
    };
    input.addEventListener("keydown", event => {
      if ( event.key === "Enter" ) {
        event.preventDefault();
        finish(true);
      }
      else if ( event.key === "Escape" ) {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener("blur", () => finish(true));
  }

  /* -------------------------------------------- */
  /*  Sort by dragging                            */
  /* -------------------------------------------- */

  /** @param {DragEvent} event */
  #onDragStart(event) {
    const card = event.target.closest?.(".svps-look-card[data-look-id]");
    if ( !card ) return;
    this.#dragId = card.dataset.lookId;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-svps-look", this.#dragId);
    card.classList.add("dragging");
  }

  /** @param {DragEvent} event */
  #onDragOver(event) {
    if ( !this.#dragId ) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    const card = event.target.closest(".svps-look-card[data-look-id]");
    this.#clearDropMarks();
    if ( !card || (card.dataset.lookId === this.#dragId) ) return;
    card.classList.add(CharacterLooks.#after(event, card) ? "drop-after" : "drop-before");
  }

  /** @param {DragEvent} event */
  async #onDrop(event) {
    if ( !this.#dragId ) return;
    event.preventDefault();
    const id = this.#dragId;
    const card = event.target.closest(".svps-look-card[data-look-id]");
    this.#onDragEnd();
    if ( !card || (card.dataset.lookId === id) ) return;
    let beforeId = card.dataset.lookId;
    if ( CharacterLooks.#after(event, card) ) {
      const next = card.nextElementSibling;
      beforeId = next?.matches?.(".svps-look-card[data-look-id]") ? next.dataset.lookId : null;
    }
    await placeLookBefore(this.actor, id, beforeId);
  }

  /** Forget the drag and its marks. */
  #onDragEnd() {
    this.#dragId = null;
    this.#clearDropMarks();
    for ( const card of this.element?.querySelectorAll(".svps-look-card.dragging") ?? [] ) card.classList.remove("dragging");
  }

  /** Remove the insert marks. */
  #clearDropMarks() {
    for ( const card of this.element?.querySelectorAll(".drop-before, .drop-after") ?? [] ) {
      card.classList.remove("drop-before", "drop-after");
    }
  }

  /**
   * Does a drop on a card land behind it? Cards stand in rows, so the horizontal half decides.
   * @param {DragEvent} event
   * @param {HTMLElement} card
   * @returns {boolean}
   */
  static #after(event, card) {
    const rect = card.getBoundingClientRect();
    return event.clientX > (rect.left + (rect.width / 2));
  }
}

/* -------------------------------------------- */

/**
 * Ask for a name.
 * @param {string} value
 * @param {string} title   A translation key
 * @returns {Promise<string|null>}
 */
async function askName(value, title) {
  const escape = foundry.utils.escapeHTML;
  const result = await foundry.applications.api.DialogV2.prompt({
    window: {title: _loc(title), icon: "fa-solid fa-shirt"},
    content: `<div class="form-group"><label>${escape(_loc("SVPS.Looks.Name"))}</label>
      <div class="form-fields"><input type="text" name="name" value="${escape(value)}" maxlength="60" autofocus></div></div>`,
    ok: {label: _loc("SVPS.Looks.Ok"), callback: (event, button) => cleanName(button.form.elements.name.value)},
    rejectClose: false
  });
  if ( result === null || result === undefined ) return null;
  return result || value;
}
