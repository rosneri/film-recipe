import assert from "node:assert/strict";
import { test } from "node:test";
import { problemsOf, secondsOf, soundOf } from "../src/film.mjs";

const clips = { player: { fps: 30, frames: 150 } };

function filmOf(scene) {
  return {
    langs: ["en"],
    scenes: [{ id: "listen", seconds: 4, caption: { en: "The plant is watered" }, ...scene }],
  };
}

test("a film with a readable caption, a proof and a long enough clip has no problems", () => {
  const film = filmOf({ proof: "The player", shots: [{ clip: "player", from: 1 }] });
  assert.deepEqual(problemsOf(film, clips), []);
  assert.equal(secondsOf(film), 4);
});

test("a caption that is too long for its scene is a problem", () => {
  const film = filmOf({ caption: { en: "word ".repeat(20).trim() } });
  assert.match(problemsOf(film, clips)[0], /needs 8.4 s to read, has 4/);
});

test("a missing language, proof or clip is a problem", () => {
  const film = { ...filmOf({ shots: [{ clip: "scan" }] }), langs: ["en", "he"] };
  assert.deepEqual(
    problemsOf(film, clips).filter((one) => !one.includes("to read")),
    [
      "listen: no he caption",
      "listen: nothing says why this is true",
      "listen: clip scan is not recorded",
    ],
  );
});

test("only the languages asked for are checked", () => {
  const film = { ...filmOf({}), langs: ["en", "he"] };
  assert.deepEqual(problemsOf(film, clips, ["en"]), []);
});

test("a clip that ends before its scene is a problem", () => {
  const film = filmOf({ proof: "The player", shots: [{ clip: "player", from: 2 }] });
  assert.deepEqual(problemsOf(film, clips), ["listen: player ends before the scene does"]);
});

test("the song fades out as the film ends", () => {
  assert.match(soundOf(44.3), /afade=t=out:st=41\.80:d=2\.5$/);
});
