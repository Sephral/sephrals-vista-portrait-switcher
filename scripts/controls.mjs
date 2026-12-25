/**
 * Ways to reach the gallery and the looks outside the token HUD: the actor sheet header and the actor directory's
 * context menu.
 */

import {openGallery} from "./gallery.mjs";
import {openLooks} from "./looks-app.mjs";
import {canDesign, canWear, getLooks, isAnimated, lookSupport} from "./looks.mjs";
import {canEdit, canSwitch, galleryActor, posesOf} from "./vista.mjs";

/* -------------------------------------------- */
/*  Sheet header and actor directory            */
/* -------------------------------------------- */

/**
 * May the current user open the gallery of this actor?
 * @param {Actor|null} actor
 * @returns {boolean}
 */
function canOpen(actor) {
  if ( !actor || actor.pack ) return false;
  return canEdit(actor) || (canSwitch(actor) && (posesOf(actor).length > 0));
}

/**
 * May the current user open the looks of this actor? Only for animated characters of Ember.
 * @param {Actor|null} actor
 * @returns {boolean}
 */
function canOpenLooks(actor) {
  if ( !actor || actor.pack || !lookSupport().ok || !isAnimated(actor) ) return false;
  return canDesign(actor) || (canWear(actor) && (getLooks(actor).length > 0));
}

/** Open the gallery of the selected token, or of the user's own character, from the menu "Module tools". */
export function openForSelection() {
  const actor = galleryActor(canvas.tokens?.controlled[0]) ?? game.user.character;
  if ( canOpen(actor) ) openGallery(actor);
  else ui.notifications.info(_loc("SVPS.Notify.SelectToken"));
}

/**
 * Add "Vista portraits" and "Looks" to the header menu of actor sheets.
 * @param {foundry.applications.api.ApplicationV2} app
 * @param {object[]} controls
 */
export function addHeaderControl(app, controls) {
  const actor = galleryActor(app.document);
  if ( canOpen(actor) ) {
    controls.push({
      icon: "fa-solid fa-masks-theater",
      label: "SVPS.Gallery.Open",
      action: "svpsOpenGallery",
      onClick: () => openGallery(actor)
    });
  }
  if ( canOpenLooks(actor) ) {
    controls.push({
      icon: "fa-solid fa-shirt",
      label: "SVPS.Looks.Open",
      action: "svpsOpenLooks",
      onClick: () => openLooks(app.document?.token ?? actor)
    });
  }
}

/**
 * Add "Vista portraits" and "Looks" to the context menu of the actor directory.
 * @param {foundry.applications.sidebar.tabs.ActorDirectory} app
 * @param {object[]} options
 */
export function addContextOptions(app, options) {
  const actorOf = li => game.actors.get(li.closest("[data-entry-id]")?.dataset.entryId);
  options.push({
    label: "SVPS.Gallery.Open",
    icon: "fa-solid fa-masks-theater",
    visible: li => canOpen(actorOf(li)),
    onClick: (event, li) => openGallery(actorOf(li))
  });
  options.push({
    label: "SVPS.Looks.Open",
    icon: "fa-solid fa-shirt",
    visible: li => canOpenLooks(actorOf(li)),
    onClick: (event, li) => openLooks(actorOf(li))
  });
}
