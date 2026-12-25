import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const fps = 30;
const stillFrames = 5;
const longestSettle = 2;

function eased(x) {
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
}

export function deviceOf({ screen, lang }) {
  return {
    viewport: { width: screen.width, height: screen.height - screen.statusBar },
    deviceScaleFactor: screen.scale,
    isMobile: true,
    hasTouch: true,
    ...screen.context,
    locale: screen.locales?.[lang] ?? lang,
  };
}

/**
 * Runs one clip as fast as the page allows and keeps every frame in which something moved.
 * Waits, clicks and zooms are added afterwards, from the clip.json written here.
 */
export async function take({ browser, config, base, state, lang, out, clip }) {
  const context = await browser.newContext({
    ...deviceOf({ ...config, lang }),
    ...(state && { storageState: state }),
  });
  await config.prepare?.({ context, base, lang });
  const page = await context.newPage();
  const view = page.viewportSize();
  const lens = await context.newCDPSession(page);
  const folder = join(out, clip.name);
  const pictures = [];
  const steps = [];
  const taps = [];
  let filming = false;

  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  await page.clock.install();

  async function frame() {
    await page.clock.runFor(1000 / fps);
    await page.evaluate((passed) => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = Number(animation.currentTime ?? 0) + passed;
      }
    }, 1000 / fps);
    const { data } = await lens.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 92,
      optimizeForSpeed: true,
    });
    pictures.push(Buffer.from(data, "base64"));
  }

  async function play(seconds) {
    for (let index = 0; index < Math.round(seconds * fps); index += 1) await frame();
  }

  async function settle() {
    let still = 0;

    for (let index = 0; index < longestSettle * fps && still < stillFrames; index += 1) {
      await frame();
      still = pictures.at(-2)?.equals(pictures.at(-1)) ? still + 1 : 0;
    }

    pictures.length -= still;
  }

  async function step(name) {
    if (!filming) {
      await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 50)));
      filming = true;
    }

    await settle();
    steps.push({ name, frame: pictures.length - 1 });
  }

  async function shown(target) {
    for (let turn = 0; turn < 120 && !(await target.isVisible()); turn += 1) {
      await page.clock.runFor(250);
      await page.waitForTimeout(100);
    }

    await target.waitFor({ timeout: 1000 });
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => undefined);
  }

  async function tap(target, until) {
    const box = await target.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;

    taps.push({ at: pictures.length / fps, x: x / view.width, y: y / view.height });
    await page.touchscreen.tap(x, y);
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => undefined);

    if (until) {
      await settle();
      await shown(until);
    }
  }

  async function drag(target, onto, seconds = 0.9) {
    const middle = ({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 });
    const from = middle(await target.boundingBox());
    const to = middle(await onto.boundingBox());
    const touch = (type, point) =>
      lens.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
    const parts = Math.round(seconds * fps);

    taps.push({
      at: pictures.length / fps,
      x: from.x / view.width,
      y: from.y / view.height,
      to: { x: to.x / view.width, y: to.y / view.height, seconds },
    });
    await touch("touchStart", from);

    for (let index = 1; index <= parts; index += 1) {
      const part = eased(index / parts);

      await touch("touchMove", {
        x: from.x + (to.x - from.x) * part,
        y: from.y + (to.y - from.y) * part,
      });
      await frame();
    }

    await touch("touchEnd");
    await page.waitForLoadState("networkidle", { timeout: 4000 }).catch(() => undefined);
  }

  async function type(text) {
    for (const letter of text) {
      await page.keyboard.type(letter);
      await play(0.12);
    }
  }

  async function scroll(pixels, seconds = 1) {
    const from = await page.evaluate(() => {
      const tallest = [document.scrollingElement, ...document.querySelectorAll("*")]
        .filter((one) => {
          const box = one.getBoundingClientRect();
          return (
            one.scrollHeight - one.clientHeight > 40 &&
            /auto|scroll/.test(getComputedStyle(one).overflowY) &&
            box.width > innerWidth / 2 &&
            one.checkVisibility()
          );
        })
        .sort((one, other) => other.scrollHeight - one.scrollHeight)[0];
      window.scroller = tallest ?? document.scrollingElement;
      return window.scroller.scrollTop;
    });
    const parts = Math.round(seconds * fps);

    for (let index = 1; index <= parts; index += 1) {
      const top = from + pixels * eased(index / parts);
      await page.evaluate((to) => (window.scroller.scrollTop = to), top);
      await frame();
    }
  }

  try {
    await page.goto(new URL(clip.start, base).href);
    await clip.run({ page, config, step, tap, drag, type, scroll, play, shown });
  } catch (error) {
    await page.screenshot({ path: join(out, `${clip.name}-failed.jpg`), type: "jpeg" });
    throw error;
  } finally {
    await context.close();
  }

  for (const [index, picture] of pictures.entries())
    writeFileSync(join(folder, `${String(index).padStart(5, "0")}.jpg`), picture);
  writeFileSync(
    join(folder, "clip.json"),
    JSON.stringify({ name: clip.name, fps, frames: pictures.length, source: "web", taps, steps }),
  );

  return { frames: pictures.length, fps, steps };
}
