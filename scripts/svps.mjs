import {MODULE_ID, TESTED_VERSIONS, setting} from "./config.mjs";
import {addContextOptions, addHeaderControl, openForSelection} from "./controls.mjs";
import {registerDebug} from "./debug.mjs";
import {saveDebugFile} from "./debug-file.mjs";
import {registerHubModule} from "./hub.mjs";
import {registerTools} from "./menu.mjs";
import {registerTips} from "./tips.mjs";
import {PortraitGallery, openGallery, refreshGalleries} from "./gallery.mjs";
import {onRenderTokenHUD} from "./hud.mjs";
import {openLookMaker} from "./look-maker.mjs";
import {CharacterLooks, openLooks, refreshLooks} from "./looks-app.mjs";
import {LOOKS_PALETTE, onRenderTokenHUDLooks} from "./looks-hud.mjs";
import {
  addLook, applyLook, currentLookConfig, getLooks, isAnimated, lookState, lookSupport, removeLook, saveCurrentLook, saveLooks,
  stepLook, updateLook
} from "./looks.mjs";
import {applyModuleLanguage} from "./language.mjs";
import {noticeNewVersions, runSelfTest} from "./selftest.mjs";
import {openSettings, registerSettings} from "./settings.mjs";
import {registerUsage} from "./usage.mjs";
import {
  applyPose, getPoses, isVistaScene, onPreCreateToken, poseState, posesOf, resolveTarget, savePoses, stepPose
} from "./vista.mjs";

/**
 * "Show me" of the looks tips: the looks window of the character whose gallery shows the tip.
 * @param {HTMLElement} root
 */
function showLooks(root) {
  const actor = foundry.applications.instances.get(root.id)?.actor;
  if ( actor ) openLooks(actor);
}

Hooks.once("init", () => {
  registerHubModule({moduleId: MODULE_ID, tested: TESTED_VERSIONS});
  registerTools(MODULE_ID, {tools: [{id: "gallery", title: "SVPS.Gallery.Open", icon: "fa-solid fa-masks-theater", category: "scene", order: 32, visible: () => game.modules.get("ember")?.active && (game.user.isGM || setting("playerSwitch") || setting("playerEdit")),
    open: () => openForSelection()}]});
  registerTips(MODULE_ID, [
    {key: "folderImport", text: "SVPS.Tips.folderImport", highlight: "[data-action='importFolder']"},
    {key: "suggestVariants", text: "SVPS.Tips.suggestVariants", highlight: "[data-action='suggest']"},
    {key: "hudSwitch", text: "SVPS.Tips.hudSwitch"},
    {key: "lookSaved", text: "SVPS.Tips.lookSaved", available: () => lookSupport().ok, show: root => showLooks(root)},
    {key: "lookDesigned", text: "SVPS.Tips.lookDesigned", available: () => lookSupport().ok, show: root => showLooks(root)}
  ]);
  registerSettings();
  registerDebug();
  registerUsage(MODULE_ID, {
    features: ["portraitSwitch", "hudSwitch", "gallerySwitch", "galleryOpened", "imagesAdded", "folderImport",
      "suggestVariants", "lookSwitch", "lookHud", "lookSaved", "lookDesigned", "looksOpened"],
    settings: ["playerSwitch", "applyTo", "transition", "playerLooks", "playerDesign"]
  });

  Hooks.on("renderTokenHUD", onRenderTokenHUD);
  Hooks.on("renderTokenHUD", onRenderTokenHUDLooks);
  Hooks.on("updateToken", onUpdateToken);
  Hooks.on("preCreateToken", onPreCreateToken);
  Hooks.on("getHeaderControlsActorSheetV2", addHeaderControl);
  Hooks.on("getActorContextOptions", addContextOptions);
  Hooks.on("updateActor", onUpdateActor);

  game.modules.get(MODULE_ID).api = {
    /** Show a pose (id, name or number; null = the actor's own portrait) on a token or character. */
    setPose: (target, pose, options) => applyPose(target, pose, options),
    /** Show the actor's own portrait again. */
    resetPose: target => applyPose(target, null),
    /** Show the next (+1) or previous (-1) pose. */
    stepPose,
    /** The gallery of an actor. */
    getPoses,
    /** Store a gallery on an actor. */
    savePoses,
    /** The usable poses of a token or actor. */
    posesOf,
    /** The current pose of a token or character. */
    poseState,
    /** Which actor and tokens a switch on this target reaches. */
    resolveTarget,
    /** Open the gallery window of an actor. */
    openGallery,
    /** Is this scene an Ember Vista? */
    isVistaScene,
    /** Open Foundry's settings dialog on the page of this module. */
    openSettings,
    /** Check the Ember integration and every gallery image (GM). */
    runSelfTest,
    /** Save the debug file of Sephral's modules (GM): about one chat message, or without an id the latest picture. */
    saveDebugFile: messageId => saveDebugFile(messageId ?? null, {moduleId: MODULE_ID}),
    PortraitGallery,
    /** Looks of animated characters (Ember's dynamic tokens): list, put on, save, design. */
    looks: {
      /** The saved looks of an actor. */
      get: getLooks,
      /** Store a list of looks on an actor. */
      save: saveLooks,
      /** Put a look (id, name or number) on a token or character. */
      apply: applyLook,
      /** Put on the next (+1) or previous (-1) look. */
      step: stepLook,
      /** The saved look a token or character wears now, if any. */
      current: lookState,
      /** The configuration of Ember's dynamic token a token or character shows now. */
      config: currentLookConfig,
      /** Save what a token or character shows now as a look. */
      saveCurrent: saveCurrentLook,
      /** Save a configuration as a new look of an actor. */
      add: addLook,
      /** Rename a look or give it a new configuration. */
      update: updateLook,
      /** Remove a look. */
      remove: removeLook,
      /** Open the looks window of a token or character. */
      open: openLooks,
      /** Open the designer for a new look or a saved one. */
      design: (actor, options) => openLookMaker(actor, options),
      /** Does this token or character show an animated dynamic token? */
      isAnimated,
      /** Can this world use looks (Ember active with the needed API)? */
      support: lookSupport,
      CharacterLooks
    }
  };
});

/** Applying a fixed module language loads its file; the version notice waits for it. */
let languageReady = Promise.resolve();

Hooks.once("i18nInit", () => {
  languageReady = applyModuleLanguage(game.settings.get(MODULE_ID, "uiLanguage"));
});

Hooks.once("ready", async () => {
  await languageReady;
  noticeNewVersions();
});

/* -------------------------------------------- */

/**
 * Keep open galleries and the token HUD current when a gallery or the actor's portrait changes.
 * @param {Actor} actor
 * @param {object} changes
 */
function onUpdateActor(actor, changes) {
  const relevant = ("img" in changes) || foundry.utils.hasProperty(changes, `flags.${MODULE_ID}`)
    || foundry.utils.hasProperty(changes, "flags.ember.portrait") || ("prototypeToken" in changes)
    || ("ownership" in changes);
  if ( !relevant ) return;
  refreshGalleries(actor);
  refreshLooks(actor);
  const hud = canvas?.hud?.token;
  if ( hud?.rendered && (hud.document?.baseActor === actor) ) hud.render();
}

/* -------------------------------------------- */

/**
 * A token showing another look: mark the worn look in the open looks window and the token HUD.
 * @param {TokenDocument} token
 * @param {object} changes
 */
function onUpdateToken(token, changes) {
  if ( !foundry.utils.hasProperty(changes, "flags.ember.dynamicToken") ) return;
  const actor = token.baseActor;
  if ( actor ) refreshLooks(actor);
  const hud = canvas?.hud?.token;
  if ( hud?.rendered && (hud.document === token) && (hud.activePalette !== LOOKS_PALETTE) ) hud.render();
}

