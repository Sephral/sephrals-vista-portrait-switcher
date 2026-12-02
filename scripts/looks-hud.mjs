/**
 * The looks palette in the token HUD: right-click an animated character on any scene, open the palette with the shirt
 * button and click a look.
 */

import {MODULE_ID, setting} from "./config.mjs";
import {fitPalette} from "./hud.mjs";
import {openLookMaker} from "./look-maker.mjs";
import {openLooks} from "./looks-app.mjs";
import {freeName, paletteColumns} from "./looks-data.mjs";
import {applyLook, canDesign, canWear, getLooks, isAnimated, lookState, lookSupport, saveCurrentLook} from "./looks.mjs";
import {countFeature} from "./usage.mjs";
import {galleryActor} from "./vista.mjs";

/** The id of the looks palette in the token HUD. */
export const LOOKS_PALETTE = "svps-looks";

/**
 * Add the shirt button and its palette to the token HUD of an animated character.
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {HTMLElement} element
 */
export function onRenderTokenHUDLooks(hud, element) {
  const token = hud.document;
  if ( !setting("lookHud") || !token || !lookSupport().ok || !isAnimated(token) ) return;
  const actor = galleryActor(token);
  if ( !actor ) return;
  const looks = getLooks(actor);
  const wearable = canWear(actor);
  const designable = canDesign(actor);
  if ( !(wearable && looks.length) && !designable ) return;
  const column = element.querySelector(".col.right");
  if ( !column || column.querySelector(`[data-palette="${LOOKS_PALETTE}"]`) ) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "control-icon svps-looks-button";
  button.dataset.action = "togglePalette";
  button.dataset.palette = LOOKS_PALETTE;
  button.dataset.tooltip = "";
  button.setAttribute("aria-label", _loc("SVPS.Looks.HUD"));
  button.innerHTML = '<i class="fa-solid fa-shirt" inert></i>';

  const palette = document.createElement("div");
  palette.className = "palette svps-palette svps-looks-palette";
  palette.dataset.palette = LOOKS_PALETTE;
  palette.innerHTML = paletteHTML(token, actor, {wearable, designable});
  palette.addEventListener("click", event => onPaletteClick(event, hud, token, actor));
  button.addEventListener("click", () => fitPalette(palette));
  column.append(button, palette);
  fitPalette(palette);
}

/* -------------------------------------------- */

/**
 * The content of the palette.
 * @param {TokenDocument} token
 * @param {Actor} actor
 * @param {{wearable: boolean, designable: boolean}} permissions
 * @returns {string}
 */
function paletteHTML(token, actor, {wearable, designable}) {
  const escape = foundry.utils.escapeHTML;
  const looks = getLooks(actor);
  const current = lookState(token)?.id ?? null;
  const tool = (action, icon, label) => `<button type="button" class="svps-tool" data-svps="${action}" data-tooltip
    aria-label="${escape(_loc(label))}"><i class="${icon}" inert></i></button>`;
  const tools = [tool("looks", "fa-solid fa-table-cells-large", "SVPS.Looks.Open")];
  // What the token wears without being saved can be kept with one click
  if ( designable && !current ) tools.push(tool("save", "fa-solid fa-camera", "SVPS.Looks.SaveUnsaved"));
  if ( designable ) tools.push(tool("design", "fa-solid fa-paintbrush", "SVPS.Looks.Design"));
  const disabled = wearable ? "" : " disabled";
  const cards = looks.map(look => `<button type="button" class="svps-pose svps-look${(look.id === current) ? " active" : ""}"
      data-svps="look" data-look-id="${look.id}" data-tooltip="${escape(look.name)}"${disabled}>
      ${look.thumb ? `<img src="${escape(look.thumb)}" alt="" loading="lazy">` : '<i class="fa-solid fa-shirt" inert></i>'}
      <span class="svps-pose-label">${escape(look.name)}</span></button>`).join("");
  const columns = paletteColumns(looks.length);
  const body = cards ? `<div class="svps-palette-grid" style="--svps-columns: ${columns}">${cards}</div>`
    : `<p class="svps-empty">${escape(_loc("SVPS.Looks.HudEmpty"))}</p>`;
  return `<div class="svps-palette-head"><span class="svps-palette-title">${escape(actor.name)}</span>
    ${tools.join("")}</div>${body}`;
}

/* -------------------------------------------- */

/**
 * Handle a click in the palette.
 * @param {PointerEvent} event
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {TokenDocument} token
 * @param {Actor} actor
 */
async function onPaletteClick(event, hud, token, actor) {
  const target = event.target.closest("[data-svps]");
  if ( !target || target.disabled ) return;
  event.preventDefault();
  event.stopPropagation();
  switch ( target.dataset.svps ) {
    case "look":
      countFeature(MODULE_ID, "lookHud");
      reopenAfterRedraw(hud, token);
      await applyLook(token, target.dataset.lookId);
      refreshPalette(hud, token, actor);
      return;
    case "looks":
      hud.togglePalette(LOOKS_PALETTE, false);
      openLooks(token);
      return;
    case "design":
      hud.togglePalette(LOOKS_PALETTE, false);
      await openLookMaker(actor, {target: token});
      return;
    case "save": {
      const look = await saveCurrentLook(token, freeName(getLooks(actor), _loc("SVPS.Looks.DefaultName")));
      if ( look ) ui.notifications.info(_loc("SVPS.Looks.Saved", {look: look.name, name: actor.name}));
      refreshPalette(hud, token, actor);
      return;
    }
  }
}

/* -------------------------------------------- */

/** The reopening that waits for the next redraw, if any. */
let pendingReopen = null;

/**
 * Ember redraws the token after a new look, which closes the HUD. Reopen it with the palette, so the next look is one
 * click away.
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {TokenDocument} token
 */
function reopenAfterRedraw(hud, token) {
  pendingReopen?.cancel();
  let timeout;
  const hookId = Hooks.on("drawToken", async placeable => {
    if ( placeable.document !== token ) return;
    pendingReopen.cancel();
    if ( (hud.rendered && (hud.document !== token)) || (placeable.scene !== canvas.scene) ) return;
    await hud.bind(placeable);
    hud.togglePalette(LOOKS_PALETTE, true);
    fitPalette(hud.element?.querySelector(`.palette[data-palette="${LOOKS_PALETTE}"]`));
  });
  pendingReopen = {cancel: () => {
    Hooks.off("drawToken", hookId);
    clearTimeout(timeout);
    pendingReopen = null;
  }};
  timeout = setTimeout(() => pendingReopen?.cancel(), 10000);
}

/**
 * Update the palette in place after a change, if the HUD did not re-render on its own.
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {TokenDocument} token
 * @param {Actor} actor
 */
export function refreshPalette(hud, token, actor) {
  const palette = hud?.element?.querySelector(`.palette[data-palette="${LOOKS_PALETTE}"]`);
  if ( !palette || (hud.document !== token) ) return;
  palette.innerHTML = paletteHTML(token, actor, {wearable: canWear(actor), designable: canDesign(actor)});
}
