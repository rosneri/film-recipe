import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** What a phone run wrote, in the recording's own seconds, moved to the clip's. */
export function marksOf({ taps = [], steps = [] }, { from, fps, frames }) {
  const inside = (at) => at >= from && (at - from) * fps < frames;

  return {
    taps: taps.filter(({ at }) => inside(at)).map((tap) => ({ ...tap, at: tap.at - from })),
    steps: steps
      .filter(({ at }) => inside(at))
      .map(({ name, at }) => ({ name, frame: Math.round((at - from) * fps) })),
  };
}

/** Turns a simulator's or a phone's own recording into a clip. */
export function phone({ config, recording, name, from, seconds, marks, fps, width = 1170 }) {
  const clip = join(config.footage, name);

  rmSync(clip, { recursive: true, force: true });
  mkdirSync(clip, { recursive: true });
  execFileSync("ffmpeg", [
    ...["-v", "error", "-ss", String(from), "-i", recording],
    ...(seconds ? ["-t", String(seconds)] : []),
    ...["-vf", `fps=${fps},scale=${width}:-2:flags=lanczos`, "-start_number", "0", "-q:v", "2"],
    join(clip, "%05d.jpg"),
  ]);

  const frames = readdirSync(clip).length;
  const said = marksOf(marks ? JSON.parse(readFileSync(marks, "utf8")) : {}, { from, fps, frames });
  const { steps, taps } = said;

  writeFileSync(
    join(clip, "clip.json"),
    JSON.stringify({ name, fps, frames, source: "phone", taps, ...(steps.length > 0 && { steps }) }),
  );
  console.log(`${name}: ${(frames / fps).toFixed(1)} s`);
}
