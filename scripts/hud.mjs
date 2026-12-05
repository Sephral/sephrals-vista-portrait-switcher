/**
 * The pose palette in the token HUD: right-click a character in a Vista, open the palette with the mask button and
 * click a portrait.
 */

import {MODULE_ID, PALETTE_ID, setting} from "./config.mjs";
import {openGallery} from "./gallery.mjs";
import {paletteColumns} from "./looks-data.mjs";
import {usablePoses} from "./poses.mjs";
import {tipUsed} from "./tips.mjs";
import {countFeature} from "./usage.mjs";
import {applyPose, canEdit, canSwitch, galleryActor, getPoses, isVistaScene, poseState} from "./vista.mjs";

/**
 * Add the mask button and its palette to the token HUD of a Vista token.
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {HTMLElement} element
 */
export function onRenderTokenHUD(hud, element) {
  const token = hud.document;
  if ( !setting("hudButton") || !isVistaScene(token?.parent) ) return;
  const actor = galleryActor(token);
  if ( !actor ) return;
  const poses = usablePoses(getPoses(actor));
  const switchable = canSwitch(actor);
  const editable = canEdit(actor);
  if ( !(switchable && poses.length) && !editable ) return;
  const column = element.querySelector(".col.right");
  if ( !column || column.querySelector(`[data-palette="${PALETTE_ID}"]`) ) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "control-icon svps-hud-button";
  button.dataset.action = "togglePalette";
  button.dataset.palette = PALETTE_ID;
  button.dataset.tooltip = "";
  button.setAttribute("aria-label", _loc("SVPS.HUD.Button"));
  button.innerHTML = '<i class="fa-solid fa-masks-theater" inert></i>';

  const palette = document.createElement("div");
  palette.className = "palette svps-palette";
  palette.dataset.palette = PALETTE_ID;
  palette.innerHTML = paletteHTML(token, actor, poses, {switchable, editable});
  palette.addEventListener("click", event => onPaletteClick(event, hud, token, actor));
  button.addEventListener("click", () => fitPalette(palette));
  column.append(button, palette);
  fitPalette(palette);
}

/* -------------------------------------------- */

/**
 * Keep a palette inside the window. It opens beside the HUD as usual and moves up when it would reach below the bottom
 * edge (tall Vista tokens, big galleries). What still does not fit scrolls inside the grid. The HUD is scaled with the
 * canvas zoom, so screen distances are turned into the palette's own pixels.
 * @param {HTMLElement|null} palette
 */
export function fitPalette(palette) {
  if ( !palette ) return;
  requestAnimationFrame(() => {
    if ( !palette.isConnected || !palette.offsetHeight ) return;
    const margin = 12;
    palette.style.removeProperty("top");
    palette.style.setProperty("--svps-palette-max", "none");
    const rect = palette.getBoundingClientRect();
    const scale = (rect.height / palette.offsetHeight) || 1;
    const grid = palette.querySelector(".svps-palette-grid");
    const frame = palette.offsetHeight - (grid?.clientHeight ?? 0);
    const room = window.innerHeight - (2 * margin);
    const wanted = Math.min(room, (frame + (grid?.scrollHeight ?? 0)) * scale);
    let top = Math.max(rect.top, margin);
    if ( (top + wanted) > (window.innerHeight - margin) ) top = Math.max(margin, window.innerHeight - margin - wanted);
    const parent = palette.offsetParent?.getBoundingClientRect();
    if ( parent && (Math.abs(top - rect.top) > 1) ) palette.style.top = `${Math.round((top - parent.top) / scale)}px`;
    palette.style.setProperty("--svps-palette-max", `${Math.floor((window.innerHeight - margin - top) / scale)}px`);
  });
}

/* -------------------------------------------- */

/**
 * The content of the palette.
 * @param {TokenDocument} token
 * @param {Actor} actor
 * @param {import("./poses.mjs").VistaPose[]} poses
 * @param {{switchable: boolean, editable: boolean}} permissions
 * @returns {string}
 */
function paletteHTML(token, actor, poses, {switchable, editable}) {
  const escape = foundry.utils.escapeHTML;
  const current = poseState(token).pose;
  const currentPose = poses.find(p => p.id === current);
  const disabled = switchable ? "" : " disabled";
  const tool = (action, icon, label, active=false) => `<button type="button" class="svps-tool${active ? " active" : ""}"
    data-svps="${action}" data-tooltip aria-label="${escape(_loc(label))}"${(action === "gallery") ? "" : disabled}>
    <i class="${icon}" inert></i></button>`;

  const tools = [];
  tools.push(tool("reset", "fa-solid fa-user", "SVPS.HUD.Reset", !currentPose));
  if ( editable ) tools.push(tool("gallery", "fa-solid fa-images", "SVPS.HUD.Gallery"));

  const cards = poses.map(pose => {
    return `<button type="button" class="svps-pose${(pose.id === current) ? " active" : ""}" data-svps="pose"
      data-pose-id="${pose.id}" data-tooltip="${escape(pose.label)}"${disabled}>
      <img src="${escape(pose.src)}" alt="" loading="lazy"${pose.mirror ? ' class="svps-mirrored"' : ""}>
      <span class="svps-pose-label">${escape(pose.label)}</span></button>`;
  }).join("");
  const columns = paletteColumns(poses.length);
  const body = cards ? `<div class="svps-palette-grid" style="--svps-columns: ${columns}">${cards}</div>`
    : `<p class="svps-empty">${escape(_loc("SVPS.HUD.Empty"))}</p>`;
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
  if ( target.dataset.svps !== "gallery" ) reopenAfterRedraw(hud, token);
  switch ( target.dataset.svps ) {
    case "pose":
      countFeature(MODULE_ID, "hudSwitch");
      tipUsed(MODULE_ID, "hudSwitch");
      await applyPose(token, target.dataset.poseId);
      break;
    case "reset":
      countFeature(MODULE_ID, "hudSwitch");
      tipUsed(MODULE_ID, "hudSwitch");
      await applyPose(token, null);
      break;
    case "gallery":
      hud.togglePalette(PALETTE_ID, false);
      openGallery(actor);
      return;
  }
  refreshPalette(hud, token, actor);
}

/* -------------------------------------------- */

/**
 * A new texture makes Foundry redraw the token at the end of its transition, which closes the HUD. Reopen it with
 * the palette, so the next portrait is one click away.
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
    hud.togglePalette(PALETTE_ID, true);
    fitPalette(hud.element?.querySelector(`.palette[data-palette="${PALETTE_ID}"]`));
  });
  pendingReopen = {cancel: () => {
    Hooks.off("drawToken", hookId);
    clearTimeout(timeout);
    pendingReopen = null;
  }};
  timeout = setTimeout(() => pendingReopen?.cancel(), 10000);
}

/** The reopening that waits for the next redraw, if any. */
let pendingReopen = null;

/* -------------------------------------------- */

/**
 * Update the palette in place after a switch, if the HUD did not re-render on its own.
 * @param {foundry.applications.hud.TokenHUD} hud
 * @param {TokenDocument} token
 * @param {Actor} actor
 */
function refreshPalette(hud, token, actor) {
  const palette = hud.element?.querySelector(`.palette[data-palette="${PALETTE_ID}"]`);
  if ( !palette || (hud.document !== token) ) return;
  const poses = usablePoses(getPoses(actor));
  palette.innerHTML = paletteHTML(token, actor, poses, {switchable: canSwitch(actor), editable: canEdit(actor)});
}

/* -------------------------------------------- */

/**
 * Re-render an open token HUD, e.g. after a setting changed.
 */
export function refreshTokenHUD() {
  const hud = canvas?.hud?.token;
  if ( !hud?.rendered ) return;
  if ( hud.activePalette === PALETTE_ID ) hud.togglePalette(null);
  hud.render();
}
