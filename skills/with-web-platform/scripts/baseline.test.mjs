import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import {
	akaOf,
	addMonths,
	areaOf,
	buildRows,
	cleanDate,
	diffTiers,
	extractFromTar,
	lookup,
	missingEngines,
	parseIndex,
	renderIndex,
	renderStatus,
	resolveId,
	toRow,
	viaAlias,
} from "./baseline.mjs";

const ALL = { chrome: "1", chrome_android: "1", edge: "1", firefox: "1", firefox_android: "1", safari: "1", safari_ios: "1" };

const data = {
	features: {
		"grid-old": { kind: "moved", redirect_target: "grid-new" },
		"grid-new": {
			kind: "feature",
			name: "Grid new",
			compat_features: ["css.properties.grid-new"],
			status: { baseline: "low", baseline_low_date: "2026-08-31", support: ALL },
		},
		has: {
			kind: "feature",
			name: ":has()",
			compat_features: ["css.selectors.has"],
			status: { baseline: "high", baseline_low_date: "≤2023-12-19", baseline_high_date: "2026-06-19", support: ALL },
		},
		sanitizer: {
			kind: "feature",
			name: "Sanitizer",
			compat_features: ["api.Element.setHTML", "api.Sanitizer"],
			status: { baseline: false, support: { chrome: "1", chrome_android: "1", edge: "1", firefox: "1", firefox_android: "1" } },
		},
		quirk: {
			kind: "feature",
			name: "Quirk",
			discouraged: { reason: "legacy" },
			compat_features: ["javascript.builtins.Quirk"],
			status: { baseline: false, support: { chrome: "1", safari: "1", safari_ios: "1", firefox: "1" } },
		},
	},
};

test("cleanDate strips the ranged-date marker", () => {
	assert.equal(cleanDate("≤2020-01-01"), "2020-01-01");
	assert.equal(cleanDate(undefined), "");
});

test("addMonths adds 30 months and clamps the day", () => {
	assert.equal(addMonths("2024-07-09", 30), "2027-01-09");
	assert.equal(addMonths("2026-08-31", 30), "2029-02-28");
	assert.equal(addMonths("2025-12-12", 1), "2026-01-12");
});

test("areaOf picks the majority compat prefix", () => {
	assert.equal(areaOf(data.features.sanitizer), "api");
	assert.equal(areaOf({ compat_features: ["http.headers.X"] }), "other");
});

test("missingEngines names a whole engine or the single browser", () => {
	assert.deepEqual(missingEngines(data.features.sanitizer.status.support), ["Safari"]);
	assert.deepEqual(missingEngines(data.features.quirk.status.support), ["chrome_android", "edge", "firefox_android"]);
	assert.deepEqual(missingEngines(ALL), []);
});

test("toRow maps tiers and projects the widely date", () => {
	const newly = toRow("grid-new", data.features["grid-new"]);
	assert.equal(newly.tier, "newly");
	assert.equal(newly.widely, "~2029-02-28");
	const widely = toRow("has", data.features.has);
	assert.equal(widely.tier, "widely");
	assert.equal(widely.newly, "2023-12-19");
	assert.equal(widely.widely, "2026-06-19");
	const limited = toRow("quirk", data.features.quirk);
	assert.equal(limited.tier, "limited");
	assert.equal(limited.discouraged, "yes");
});

test("buildRows skips moved entries and resolveId follows them", () => {
	const ids = buildRows(data).map((r) => r.id);
	assert.deepEqual(ids, ["grid-new", "has", "quirk", "sanitizer"]);
	assert.equal(resolveId(data, "grid-old"), "grid-new");
	assert.equal(resolveId(data, "nope"), null);
});

test("index round-trips through render and parse", () => {
	const rows = buildRows(data);
	const text = renderIndex(rows, { version: "9.9.9", date: "2026-12-18" });
	assert.match(text, /^# web-features 9\.9\.9 .*regenerated 2026-12-18/);
	assert.deepEqual(parseIndex(text), rows);
});

test("renderStatus groups by area and tier and reports unknown ids", () => {
	const rows = buildRows(data);
	const byId = new Map(rows.map((r) => [r.id, r]));
	const { text, unknown } = renderStatus(byId, { css: ["has", "grid-new"], api: ["sanitizer", "ghost"] }, { version: "9.9.9", date: "2026-12-18" });
	assert.deepEqual(unknown, ["ghost"]);
	assert.match(text, /## CSS\n\n### Widely available[\s\S]*`has` \| 2026-06-19/);
	assert.match(text, /### Newly available[\s\S]*`grid-new` \| 2026-08-31 \| ~2029-02-28/);
	assert.match(text, /## Web APIs[\s\S]*`sanitizer` \| Safari/);
});

test("lookup prefers exact id, then prefix and word matches", () => {
	const rows = buildRows(data);
	assert.deepEqual(lookup(rows, "has").map((r) => r.id), ["has"]);
	assert.deepEqual(lookup(rows, "grid").map((r) => r.id), ["grid-new"]);
	assert.deepEqual(lookup(rows, "zzz"), []);
});

test("diffTiers reports curated tier changes only", () => {
	const before = [{ id: "a", tier: "newly" }, { id: "b", tier: "limited" }];
	const after = [{ id: "a", tier: "widely" }, { id: "b", tier: "newly" }];
	assert.deepEqual(diffTiers(before, after, new Set(["a"])), ["a: newly -> widely"]);
});

test("extractFromTar finds a file inside a ustar archive", () => {
	const header = (name, size) => {
		const h = Buffer.alloc(512);
		h.write(name, 0);
		h.write(size.toString(8).padStart(11, "0") + "\0", 124);
		return h;
	};
	const pad = (b) => Buffer.concat([b, Buffer.alloc((512 - (b.length % 512)) % 512)]);
	const a = Buffer.from("readme");
	const b = Buffer.from('{"features":{}}');
	const tar = Buffer.concat([header("package/README.md", a.length), pad(a), header("package/data.json", b.length), pad(b), Buffer.alloc(1024)]);
	assert.equal(extractFromTar(tar, "package/data.json").toString(), '{"features":{}}');
	assert.equal(extractFromTar(tar, "package/missing.json"), null);
	assert.ok(gzipSync(tar).length > 0);
});

test("akaOf lists compat-key leaves and skips the feature's own id", () => {
	const f = { compat_features: ["javascript.functions", "javascript.functions.arrow_functions", "javascript.functions.default_parameters"] };
	assert.equal(akaOf("functions", f), "arrow_functions default_parameters");
	assert.equal(akaOf("x", {}), "");
});

test("lookup falls back to compat-key names after id and name matches", () => {
	const rows = [
		{ id: "functions", name: "Functions", tier: "widely", aka: "arrow_functions default_parameters" },
		{ id: "arrow-keys", name: "Arrow keys", tier: "widely", aka: "" },
		{ id: "dom", name: "DOM", tier: "widely", aka: "getBoundingClientRect" },
	];
	assert.deepEqual(lookup(rows, "arrow").map((r) => r.id), ["arrow-keys", "functions"]);
	assert.deepEqual(lookup(rows, "arrow-functions").map((r) => r.id), ["functions"]);
	assert.deepEqual(lookup(rows, "getboundingclientrect").map((r) => r.id), ["dom"]);
	assert.equal(viaAlias(rows[0], "arrow"), "arrow_functions");
	assert.equal(viaAlias(rows[1], "arrow"), "");
	assert.equal(lookup(rows, "arr").some((r) => r.id === "functions"), false);
});
