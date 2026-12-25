import { execFileSync } from "node:child_process";
import { basename, dirname, extname, join } from "node:path";
import { readFilm, secondsOf, soundOf } from "./film.mjs";

/** Lays a song under a finished film, without encoding its picture again. */
export function sound({ path, song, video, out }) {
  const film = readFilm(path);
  const seconds = String(secondsOf(film));
  const heard = out ?? join(dirname(video), `${basename(video, extname(video))}-sound.mp4`);

  execFileSync("ffmpeg", [
    ...["-v", "error", "-y", "-i", video, "-ss", String(film.song?.from ?? 0), "-i", song],
    ...["-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", soundOf(secondsOf(film))],
    ...["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", seconds],
    ...["-map_metadata", "-1", "-movflags", "+faststart", heard],
  ]);
  console.log(heard);
}
