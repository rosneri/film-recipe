import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { holdProblemsOf } from "./holds.mjs";

export const wordsPerSecond = 2.6;
export const settle = 0.7;

export function readFilm(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function secondsOf(film) {
  return film.scenes.reduce((sum, scene) => sum + scene.seconds, 0);
}

export function soundOf(seconds) {
  const out = 2.5;
  return `loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=in:d=0.8,afade=t=out:st=${(seconds - out).toFixed(2)}:d=${out}`;
}

export function readClips(film, footage) {
  const names = [
    ...new Set(film.scenes.flatMap((scene) => (scene.shots ?? []).map((shot) => shot.clip))),
  ];
  return Object.fromEntries(
    names.map((name) => {
      const path = join(footage, name, "clip.json");
      return [name, existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined];
    }),
  );
}

export function problemsOf(film, clips, langs = film.langs) {
  const problems = [];
  for (const scene of film.scenes) {
    for (const lang of langs) {
      const caption = scene.caption?.[lang];
      if (!caption) problems.push(`${scene.id}: no ${lang} caption`);
      const count = `${scene.kicker?.[lang] ?? ""} ${caption ?? ""}`.trim().split(/\s+/).length;
      const needed = settle + count / wordsPerSecond;
      if (scene.seconds < needed)
        problems.push(
          `${scene.id}: ${lang} needs ${needed.toFixed(1)} s to read, has ${scene.seconds}`,
        );
      const said = scene.say?.[lang];
      if (said && said.split(/\s+/).length / wordsPerSecond > scene.seconds)
        problems.push(`${scene.id}: ${lang} narration is longer than the scene`);
    }
    if (scene.shots?.length && !scene.proof)
      problems.push(`${scene.id}: nothing says why this is true`);
    for (const shot of scene.shots ?? []) {
      const clip = clips[shot.clip];
      if (!clip) {
        problems.push(`${scene.id}: clip ${shot.clip} is not recorded`);
        continue;
      }
      const end = (shot.from ?? 0) + scene.seconds * (shot.speed ?? 1);
      problems.push(...holdProblemsOf(clip, shot, scene.seconds).map((one) => `${scene.id}: ${one}`));
      if (!clip.steps && end > clip.frames / clip.fps + 0.05)
        problems.push(`${scene.id}: ${shot.clip} ends before the scene does`);
    }
  }
  return problems;
}
