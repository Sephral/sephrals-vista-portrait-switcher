import assert from "node:assert/strict";
import test from "node:test";

import {
  cleanName, cycleLook, findLook, freeName, lookConfig, lookOf, moveLook, normalizeLook, normalizeLooks, paletteColumns,
  placeLook, sameLook
} from "../scripts/looks-data.mjs";

let next = 0;
const makeId = () => `id${++next}`;

const config = (overrides={}) => ({
  formatVersion: 2, templateId: "kiska", build: "lithe", stance: "action",
  layers: {torso: {partId: "torsoA"}, cloak: {partId: "cloakRed", offset: {x: 2, y: 0}}, hat: {partId: null}},
  colors: {cloth1: "#aa0000", skin1: "#d4a373"},
  ...overrides
});

test("lookConfig keeps the configuration and drops anything else", () => {
  const clean = lookConfig({...config(), document: {}, template: {id: "kiska"}, junk: 1});
  assert.deepEqual(Object.keys(clean).sort(), ["build", "colors", "formatVersion", "layers", "stance", "templateId"]);
  assert.equal(lookConfig({layers: {}}), null);
  assert.equal(lookConfig(null), null);
  assert.deepEqual(lookConfig({templateId: "human"}), {templateId: "human", layers: {}, colors: {}});
});

test("lookConfig copies, so later changes do not leak into the look", () => {
  const source = config();
  const clean = lookConfig(source);
  source.layers.torso.partId = "changed";
  assert.equal(clean.layers.torso.partId, "torsoA");
});

test("normalizeLook needs a configuration and keeps only picture data URLs", () => {
  assert.equal(normalizeLook({name: "x"}, makeId), null);
  const look = normalizeLook({name: "  Battle   gear ", config: config(), thumb: "https://example.org/a.png"}, makeId);
  assert.equal(look.name, "Battle gear");
  assert.equal(look.thumb, "");
  assert.ok(look.id);
  assert.equal(normalizeLook({config: config(), thumb: "data:image/webp;base64,AAA"}, makeId).thumb, "data:image/webp;base64,AAA");
});

test("normalizeLooks drops broken entries and gives every look its own id", () => {
  const looks = normalizeLooks([{id: "a", name: "A", config: config()}, {id: "a", name: "B", config: config()}, null,
    {name: "no config"}], makeId);
  assert.equal(looks.length, 2);
  assert.notEqual(looks[0].id, looks[1].id);
  assert.deepEqual(normalizeLooks("nonsense", makeId), []);
});

test("cleanName trims and shortens", () => {
  assert.equal(cleanName("  a   b  "), "a b");
  assert.equal(cleanName("x".repeat(80)).length, 60);
  assert.equal(cleanName(null), "");
});

test("findLook finds by id, number and name", () => {
  const looks = normalizeLooks([{id: "a", name: "Travel", config: config()}, {id: "b", name: "Battle", config: config()}], makeId);
  assert.equal(findLook(looks, "b").name, "Battle");
  assert.equal(findLook(looks, 1).name, "Travel");
  assert.equal(findLook(looks, "2").name, "Battle");
  assert.equal(findLook(looks, " battle ").id, "b");
  assert.equal(findLook(looks, "Festive"), null);
  assert.equal(findLook(looks, null), null);
});

test("cycleLook goes round both ways", () => {
  const looks = normalizeLooks([{id: "a", name: "A", config: config()}, {id: "b", name: "B", config: config()},
    {id: "c", name: "C", config: config()}], makeId);
  assert.equal(cycleLook(looks, "c", 1).id, "a");
  assert.equal(cycleLook(looks, "a", -1).id, "c");
  assert.equal(cycleLook(looks, null, 1).id, "a");
  assert.equal(cycleLook(looks, null, -1).id, "c");
  assert.equal(cycleLook([], "a", 1), null);
});

test("freeName adds the next free number", () => {
  const looks = normalizeLooks([{name: "New look", config: config()}, {name: "New look 2", config: config()}], makeId);
  assert.equal(freeName(looks, "New look"), "New look 3");
  assert.equal(freeName(looks, "Battle"), "Battle");
  assert.equal(freeName([], ""), "Look");
});

test("moveLook moves one place and stays inside the list", () => {
  const looks = normalizeLooks([{id: "a", name: "A", config: config()}, {id: "b", name: "B", config: config()}], makeId);
  assert.deepEqual(moveLook(looks, "b", -1).map(l => l.id), ["b", "a"]);
  assert.deepEqual(moveLook(looks, "a", -1).map(l => l.id), ["a", "b"]);
  assert.deepEqual(looks.map(l => l.id), ["a", "b"]);
});

test("sameLook compares what is shown, not how it is written", () => {
  const a = config();
  const b = config({layers: {cloak: {partId: "cloakRed", offset: {x: 2, y: 0}}, torso: {partId: "torsoA"}}, formatVersion: 3,
    colors: {skin1: "#d4a373", cloth1: "#aa0000"}});
  assert.ok(sameLook(a, b));
  assert.ok(!sameLook(a, config({colors: {cloth1: "#0000aa", skin1: "#d4a373"}})));
  assert.ok(!sameLook(a, config({templateId: "human"})));
  assert.ok(!sameLook(a, config({layers: {torso: {partId: "torsoA"}, cloak: {partId: "cloakRed"}}})));
  assert.ok(!sameLook(a, null));
});

test("lookOf finds the worn look", () => {
  const looks = normalizeLooks([{id: "a", name: "A", config: config()},
    {id: "b", name: "B", config: config({colors: {cloth1: "#0000aa"}})}], makeId);
  assert.equal(lookOf(looks, config({colors: {cloth1: "#0000aa"}})).id, "b");
  assert.equal(lookOf(looks, config({build: "heavy"})), null);
  assert.equal(lookOf(looks, null), null);
});

test("placeLook moves a dragged look in front of another one or to the end", () => {
  const looks = ["a", "b", "c", "d"].map(id => ({id}));
  const ids = list => list.map(l => l.id).join("");
  assert.equal(ids(placeLook(looks, "d", "b")), "adbc");
  assert.equal(ids(placeLook(looks, "a", "c")), "bacd");
  assert.equal(ids(placeLook(looks, "b", null)), "acdb", "null puts it at the end");
  assert.equal(ids(placeLook(looks, "b", "b")), "abcd", "onto itself nothing moves");
  assert.equal(ids(placeLook(looks, "x", "a")), "abcd", "an unknown look changes nothing");
  assert.equal(ids(placeLook(looks, "c", "gone")), "abdc", "an unknown target puts it at the end");
  assert.equal(ids(looks), "abcd", "the list itself stays as it was");
});

test("paletteColumns keeps small palettes in one row and widens big ones", () => {
  assert.deepEqual([0, 1, 3, 4, 5, 8, 9, 16, 17, 25, 36, 80].map(paletteColumns), [1, 1, 3, 4, 4, 4, 4, 4, 5, 5, 6, 6]);
});
