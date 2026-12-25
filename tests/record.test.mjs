import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { chromiumOf, launchOptions, readConfig } from "../src/config.mjs";
import { record } from "../src/record.mjs";
import { take } from "../src/take.mjs";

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

test("a drag moves a finger from one element to the other and is written with its path", async () => {
  const config = await readConfig("example/film.config.mjs");
  const browser = await chromiumOf(config).launch(launchOptions("en"));
  const out = mkdtempSync(join(tmpdir(), "film-test-"));
  const html = `<meta name="viewport" content="width=device-width"><style>b{position:absolute;left:40px;width:80px;height:80px;touch-action:none}</style>
    <b id="low" style="top:400px">low</b><b id="top" style="top:100px">top</b><p>waiting</p>
    <script>low.addEventListener("touchend",(event)=>{const {clientX,clientY}=event.changedTouches[0];
    document.querySelector("p").textContent=document.elementFromPoint(clientX,clientY).id})</script>`;
  let landed;

  await take({
    browser,
    config,
    lang: "en",
    out,
    clip: {
      name: "drag",
      start: `data:text/html,${encodeURIComponent(html)}`,
      async run({ page, step, drag }) {
        await step("before");
        await drag(page.locator("#low"), page.locator("#top"), 0.5);
        await step("after");
        landed = await page.locator("p").textContent();
      },
    },
  });
  await browser.close();

  const { taps } = JSON.parse(readFileSync(join(out, "drag", "clip.json"), "utf8"));

  assert.equal(landed, "top");
  assert.equal(taps.length, 1);
  assert.equal(taps[0].to.seconds, 0.5);
  assert.ok(taps[0].to.y < taps[0].y);
});
