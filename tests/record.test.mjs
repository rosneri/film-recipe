import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readConfig } from "../src/config.mjs";
import { record } from "../src/record.mjs";

test("a run films the example and writes its steps and clicks", async () => {
  const footage = mkdtempSync(join(tmpdir(), "film-test-"));
  const config = { ...(await readConfig("example/film.config.mjs")), footage };

  assert.equal(await record({ config, names: ["water-a-plant"], lang: "en", together: 1 }), true);

  const clip = JSON.parse(readFileSync(join(footage, "water-a-plant", "clip.json"), "utf8"));

  assert.deepEqual(
    clip.steps.map((step) => step.name),
    ["the list", "all the plants", "the fern opens", "watered"],
  );
  assert.equal(clip.taps.length, 2);
  assert.ok(clip.frames < 150, `${clip.frames} frames: a run records no waiting`);
});
