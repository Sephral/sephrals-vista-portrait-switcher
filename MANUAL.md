# Sephral’s Vista Portrait Switcher: Manual

This manual covers the details. For a quick overview see the [README](README.md).

## The gallery

Right click a character in the actor directory and choose *Vista portraits*, or open the gallery from the palette in the token HUD. Every character has its own gallery.

* **Add image** picks one image, **Import folder** adds every image of a folder at once. Images that are already in the gallery are skipped.
* **Suggest alternates** looks next to the actor image and the token image for images whose names start the same way, for example *merchant_angry.webp* next to *merchant.webp*. That also finds the extra portraits Ember ships for some NPCs.
* **Name** each portrait, sort it to the front or the back, or remove it. Removing only takes it out of the gallery, the file stays.
* **Height** in feet keeps kneeling or sitting figures at the right size. Empty means the height of the character's own portrait.
* **Mirror** flips a figure that faces the other way than the character's own portrait.
* Click a portrait to show it. Changes in the gallery are saved at once.
* The gear in the title bar opens the settings of the module.

## Switching in a Vista

Right click a character's token in a Vista and click the mask button in the token HUD. The palette lists the portraits of the gallery, the first entry shows the character's own portrait again. The palette stays open for the next change. Everyone sees the switch right away, with the transition from the settings.

Tokens that are not linked to their actor switch alone, so every guard of a squad can show a different mood. For linked characters the setting *A switch changes* decides whether every Vista changes or only the current one.

## Looks of animated characters

Many characters are drawn as animated tokens built from parts: the body of an ancestry, face, hair, marks, clothes, armor and gear, each with its colors, in a build and a stance. A **look** keeps all of that. Characters can have as many looks as you like, and switching changes everything a look holds, from the face to the boots.

**Where:** the shirt button in the token HUD of an animated character (on every scene, not only in Vistas), *Looks* in the header menu of its sheet, or *Looks* in the context menu of the actor directory. In the token HUD palette the camera keeps an unsaved look with one click, the brush opens the designer.

**Big palettes:** the portrait and look palettes of the token HUD use up to six columns, move up beside tall Vista tokens and scroll inside the window, so 36 portraits fit on one screen. Long names wrap to a second line.

**The looks window** shows every look as a picture. A click puts it on, the worn look is marked. When the character wears something that is not saved (changed in the token maker of the token configuration, for example), a dashed card *Current, not saved* comes first with its picture. With the right to design:

* **Save look** on the dashed card keeps what the character wears now. **Design a new look** opens the designer with it.
* The brush on a card opens the look in the designer. The ⋮ button or a right click opens the card menu: put on, edit, overwrite with the current look, rename, copy, move forward or back, remove.
* Drag a card onto another to sort the looks. Double click a name to rename it in place (Enter saves, Escape keeps the old name).
* The window fits its height to the looks and scrolls when there are many. Resized by hand, the cards and their pictures grow and shrink with it, like the portraits in the gallery window.

**The designer** is the token maker of the animated tokens, opened on a copy of the look: everything it offers can be changed, from the ancestry body and the build to every part, offset and color. Its save button stores the result as a look (it asks for the name and whether to put it on right away). A saved look that was changed is overwritten, or kept with *Save as a new look*. The designer uses the window of the token maker, so only one of the two is open at a time. Nothing on the character changes until a look is put on. Parts that Ember restricts stay hidden for players, the GM can show them with Ember's own switch in the title bar.

**Who changes:** for a linked character, a look goes on its prototype token and on all its tokens. *A switch changes* decides whether that means the tokens of every scene or only of the viewed scene. Tokens that are not linked to their actor wear their own look, so every bandit of a group can look different. The token and the portrait in the sheet are drawn again, and the stored picture of the character up to date.

The looks are stored on the character (`flags.sephrals-vista-portrait-switcher.looks`), each with its token configuration and a small picture.

## Settings

All options are in *Game Settings → Configure Settings → Sephral’s Vista Portrait Switcher*:

| Setting | What it does |
| --- | --- |
| Language | Follow Foundry, German or English, for you |
| Players switch portraits | Players may switch the Vista portraits of the characters they own (GM) |
| Players edit galleries | Players may add, rename and remove the portraits of the characters they own (GM) |
| A switch changes | All Vista tokens of the character, or only the tokens in the current Vista (GM) |
| New tokens keep the portrait | A character placed in a Vista starts with the portrait chosen last (GM) |
| Announce in chat | A short chat message with the new portrait after every switch (GM) |
| Transition | How the old portrait turns into the new one: none, fade, swirl, morph, hologram and more (GM) |
| Transition duration (ms) | Duration of the transition (GM) |
| Button in the token HUD | The mask button with the palette (for you) |
| Players switch looks | Players may switch the looks of the animated characters they own (GM) |
| Players design looks | Players may build, save and change looks for the characters they own in the token maker (GM) |
| Looks in the token HUD | The shirt button with the looks of animated characters (for you) |
| Self test | Checks the connection to Ember's Vistas and every image of every gallery (GM) |
| Debug file | Saves a file for bug reports, see [Debug file](#debug-file) (GM) |

## Tips

`Show tips (Did you know?)` shows one short tip at the top of the gallery window about a feature this browser has not used yet in this world, for example the folder import or the looks. `Show me` points at the control or opens the place, the arrow shows the next tip, the cross hides a tip for good, `No tips` switches the line off. It is a personal setting, on by default. The state stays in the browser and nothing is sent anywhere.

## Usage statistics

The module can take part in a small usage report shared by all of Sephral’s modules. Nothing is counted or sent until the GM agrees: shortly after the world starts, the active GM is asked, and the question comes back at every start until there is an answer. The answer counts for all of Sephral’s modules in the world. *Share usage statistics* in the module settings turns the report on or off at any time, and *Manage statistics* below it shows what the report contains right now.

With the GM’s consent only the active GM’s browser counts, and it sends at most one report a day. The counts are kept in a hidden world setting, so all browsers and computers of the GM count together, and turning the statistics off deletes them. A copy of a world gets its own world ID. The question lists everything the report contains, from the Foundry version to a random world ID. For the Portrait Switcher it holds:

* on how many of the last 30 days the module was used
* how often portraits are switched in a Vista, from the token HUD or in the gallery, the gallery is opened, images are added or imported from a folder and variants are suggested
* how often looks are switched (and how often from the token HUD), saved and designed, and how often the looks window is opened
* the settings *Players switch portraits*, *A switch changes*, *Transition*, *Players switch looks* and *Players design looks* (only the chosen option)
* where errors occur in the module code: file, line, error type and whether the error arose in the module itself, in Foundry, in the game system or in another module, never the error message or the name of another module

No names, chat messages, notes, dice results or other content of the world are sent.

## Self test

After an update of Ember or Foundry the GM gets a short notice. The self test in the settings checks that Ember's Vistas and the parts that looks need can still be found, loads every image of every gallery and posts the result as a chat message only the GM sees, with the images that cannot be loaded.

## Module tools

When Sephral's modules bring more than two tools, one button in the token controls on the left collects them: *Sephral’s Module Tools* (grid icon). A click opens a small window that lists every tool by name, sorted into categories. With many modules it has a tab for each category, a search and the tools used last. It only shows what this user may use.

The star behind a name keeps a tool in the bar, right below the button, and another click takes it out again. Every user decides this for themselves. Until then a few tools are chosen. Switches that show a state, for example a running recording, always stay in the bar, and so do the buttons of all other modules.

Arrow keys move through the list, Enter opens a tool and Escape closes the window. With one or two tools there is no such button, and the modules keep their own buttons in the bar.

This module is listed as *Vista portraits*. It opens the gallery of the selected token or of your own character.

## Debug file

For bug reports, the GM saves one file about all of Sephral’s modules in this world: `Save debug file` in the module settings, or `Save Debug File (Sephral’s Modules)` in the context menu of a chat message. It holds the versions of Foundry, the system and the active modules, the settings of the modules and what they recorded, for the Vista Portrait Switcher the verified and installed versions, how many characters have a gallery with how many portraits or looks, what of Ember's interface for looks is missing and which scenes are Vistas. Macros call `game.modules.get("sephrals-vista-portrait-switcher").api.saveDebugFile()`.

It starts with a short summary and also lists where the world runs, the errors and warnings of the session from every source and the core and system settings the module depends on. The file contains chat text, whispers and error messages. Check it before you share it.

## Sephral’s Modules

The first button in the module settings, *Sephral’s Modules* (GMs only), opens one window for all of Sephral's modules in the world: the version, self test, settings, manual and demo video of each, a button that switches on an installed module that is off (Foundry then reloads the world for everyone), and the debug file. Below, *More from Sephral* lists other modules that fit the game system of the world, shown only after a click, each with its demo video and an *Install* button. Foundry installs modules only on its setup screen, so the button copies the module's link (manifest URL) and shows the steps with a short clip. When the GM launches the world again, the window opens once with the new module and its *Enable* button. The list is part of the module. Only a video you start is loaded, from the module page on GitHub. If the GM agreed to the usage statistics, the window also counts how it is used: opened, the other modules shown, a video or install link of one of them, a module installed or switched on from it. It never records which module.

## API

`game.modules.get("sephrals-vista-portrait-switcher").api` offers:

| Function | What it does |
| --- | --- |
| `setPose(target, pose)` | Shows a portrait on a token or character, by id, name or number. `null` shows the character's own portrait |
| `resetPose(target)` | Shows the character's own portrait again |
| `stepPose(target, step)` | Shows the next (`1`) or previous (`-1`) portrait |
| `getPoses(actor)` | The gallery of a character |
| `savePoses(actor, poses)` | Stores a gallery on a character |
| `posesOf(target)` | The usable portraits of a token or character |
| `poseState(target)` | The current portrait of a token or character |
| `openGallery(actor)` | Opens the gallery of a character |
| `isVistaScene(scene)` | Whether a scene is an Ember Vista |
| `openSettings()` | Opens the settings of the module |
| `runSelfTest()` | Runs the self test (GM) |
| `saveDebugFile()` | Saves the debug file of Sephral’s modules (GM) |
| `looks.get(actor)` | The saved looks of a character |
| `looks.apply(target, look)` | Puts a look on a token or character, by id, name or number |
| `looks.step(target, step)` | Puts on the next (`1`) or previous (`-1`) look |
| `looks.current(target)` | The saved look a token or character wears now, or `null` |
| `looks.config(target)` | The animated token configuration a token or character shows now |
| `looks.saveCurrent(target, name)` | Saves what a token or character shows now as a look |
| `looks.add(actor, {name, config})` | Saves a configuration as a new look |
| `looks.update(actor, id, {name, config})` | Renames a look or gives it a new configuration |
| `looks.remove(actor, id)` | Removes a look |
| `looks.open(target)` | Opens the looks window of a token or character |
| `looks.design(actor, {lookId})` | Opens the designer for a new look or a saved one |

## Limits

* The module needs your copy of the Ember module and contains no Ember content itself. On scenes that are not Vistas it stays out of the way, apart from the looks of animated characters.
* Looks build on the animated tokens and their token maker, which are not a documented interface. The self test names the part that is missing after an update. Verified with Ember 0.6.4 on Foundry 14.371.
* Portraits look best as transparent full body figures with the feet at the lower edge, like Ember's own Vista portraits.
