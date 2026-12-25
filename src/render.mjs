import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromiumOf, launchOptions } from "./config.mjs";
import { problemsOf, readClips, readFilm, secondsOf } from "./film.mjs";
import { laidOut } from "./holds.mjs";

export const shapes = { wide: [1920, 1080], tall: [1080, 1920] };

/** The post-processing: puts the run's frames, clicks and steps together with waits, zooms and captions. */
export async function render({ config, path, lang, shape, fps, stills, draft }) {
  const film = { ...readFilm(path), lang };
  const clips = readClips(film, config.footage);
  const problems = problemsOf(film, clips, [lang]);

  for (const problem of problems) console.log(`! ${problem}`);
  if (problems.length > 0 && !draft) return false;

  const name = `${film.name}-${lang}-${shape}`;
  const total = secondsOf(film);
  const browser = await chromiumOf(config).launch({
    ...launchOptions(lang),
    args: ["--allow-file-access-from-files"],
  });
  const stage = () => openStage({ browser, config, film: placed(film, clips), clips, shape });

  mkdirSync(config.out, { recursive: true });
  for (const [clip, one] of Object.entries(clips))
    if (one) one.url = pathToFileURL(join(config.footage, clip)).href;

  try {
    if (stills) {
      const page = await stage();
      const times = stills === "scenes" ? middlesOf(film) : stills.split(",").map(Number);

      for (const [index, time] of times.entries())
        await shoot(page, time, join(config.out, `${name}-${String(index + 1).padStart(2, "0")}.jpg`));

      console.log(`${times.length} stills in ${config.out}`);
      return true;
    }

    const frames = Math.round(total * fps);
    const folder = mkdtempSync(join(tmpdir(), "film-"));
    const video = join(config.out, `${name}.mp4`);
    const workers = Math.min(4, availableParallelism());

    try {
      await Promise.all(
        Array.from({ length: workers }, async (_, worker) => {
          const page = await stage();
          const last = Math.floor((frames * (worker + 1)) / workers);

          for (let frame = Math.floor((frames * worker) / workers); frame < last; frame += 1)
            await shoot(page, frame / fps, join(folder, `${String(frame).padStart(6, "0")}.jpg`));
        }),
      );
      encode(join(folder, "%06d.jpg"), fps, video);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }

    writeFileSync(join(config.out, `${name}.vtt`), captionsOf(film));
    console.log(`${video} · ${total.toFixed(1)} s · ${frames} frames`);
    return true;
  } finally {
    await browser.close();
  }
}

function placed(film, clips) {
  return {
    ...film,
    scenes: film.scenes.map((scene) => ({
      ...scene,
      shots: (scene.shots ?? [])
        .filter((shot) => clips[shot.clip])
        .map((shot) => ({ ...shot, laid: laidOut(clips[shot.clip], shot, scene.seconds) })),
    })),
  };
}

async function openStage({ browser, config, film, clips, shape }) {
  const [width, height] = shapes[shape];
  const page = await browser.newPage({ viewport: { width, height } });
  const { theme, screen, footage } = config;
  const fileOf = (path) => path && pathToFileURL(path).href;
  const fontOf = (font) => font && { ...font, file: fileOf(font.file) };

  page.on("pageerror", (error) => console.log(`! ${error.message}`));
  await page.addInitScript(
    (given) => Object.assign(window, given),
    {
      film,
      clips,
      pictures: pathToFileURL(join(footage, "pictures")).href,
      theme: {
        ...theme,
        logo: fileOf(theme.logo),
        title: fontOf(theme.title),
        text: fontOf(theme.text),
        statusBar: screen.statusBar / screen.height,
      },
    },
  );
  await page.goto(new URL("stage.html", import.meta.url).href);
  await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())));

  return page;
}

async function shoot(page, time, path) {
  await page.evaluate((at) => window.seek(at), time);
  await page.screenshot({ path, type: "jpeg", quality: 94 });
}

function encode(pattern, fps, video) {
  const bt709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];

  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-framerate", String(fps), "-i", pattern],
    ...["-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p"],
    ...["-c:v", "libx264", "-preset", "medium", "-crf", "17", ...bt709],
    ...["-movflags", "+faststart", video],
  ]);
}

function startsOf(film) {
  let start = 0;

  return film.scenes.map((scene) => {
    const from = start;
    start += scene.seconds;

    return { scene, from, to: start };
  });
}

function middlesOf(film) {
  return startsOf(film).map(({ scene, from }) => from + scene.seconds * 0.6);
}

function captionsOf(film) {
  const clock = (seconds) => new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23);
  const cues = startsOf(film).map(
    ({ scene, from, to }) =>
      `${clock(from)} --> ${clock(to)}\n${scene.say?.[film.lang] ?? scene.caption[film.lang]}\n`,
  );

  return `WEBVTT\n\n${cues.join("\n")}`;
}
