#!/usr/bin/env node
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { readConfig } from "./config.mjs";
import { phone } from "./phone.mjs";
import { allButOne, record } from "./record.mjs";
import { render, shapes } from "./render.mjs";
import { sound } from "./sound.mjs";

const usage = `film record [clip…]                       films the clips fast; writes frames and clip.json
film render <film.json> [--shape wide|tall|all] [--stills scenes|2,5.5] [--draft]
                                          adds clicks, waits, zooms and captions
film sound <film.json> --song <file> --video <film.mp4> [--to <file>]
film phone <recording> --name <clip> [--marks <marks.json>] [--from 0] [--seconds 8]

Everywhere: --config film.config.mjs  --footage <folder>  --out <folder>  --lang en`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    config: { type: "string" },
    footage: { type: "string" },
    out: { type: "string" },
    lang: { type: "string" },
    together: { type: "string", default: String(allButOne) },
    shape: { type: "string", default: "all" },
    stills: { type: "string" },
    draft: { type: "boolean", default: false },
    fps: { type: "string", default: "30" },
    song: { type: "string" },
    video: { type: "string" },
    to: { type: "string" },
    name: { type: "string" },
    marks: { type: "string" },
    from: { type: "string", default: "0" },
    seconds: { type: "string" },
  },
});

const [command, ...rest] = positionals;
const fps = Number(values.fps);

async function settings() {
  const config = await readConfig(values.config);

  return {
    ...config,
    ...(values.footage && { footage: resolve(values.footage) }),
    ...(values.out && { out: resolve(values.out) }),
    lang: values.lang ?? config.lang,
  };
}

const commands = {
  async record() {
    const config = await settings();

    return record({ config, names: rest, lang: config.lang, together: Number(values.together) });
  },
  async render() {
    const config = await settings();
    const { stills, draft } = values;
    const asked = values.shape === "all" ? Object.keys(shapes) : [values.shape];
    let whole = true;

    for (const path of rest)
      for (const shape of asked)
        whole = (await render({ config, path, lang: config.lang, shape, fps, stills, draft })) && whole;

    return whole;
  },
  async sound() {
    sound({ path: rest[0], song: values.song, video: values.video, out: values.to });

    return true;
  },
  async phone() {
    const { name, marks } = values;
    const from = Number(values.from);
    const seconds = values.seconds && Number(values.seconds);

    phone({ config: await settings(), recording: resolve(rest[0]), name, from, seconds, marks, fps });

    return true;
  },
};

if (!commands[command]) {
  console.log(usage);
  process.exit(command ? 1 : 0);
}

try {
  process.exitCode = (await commands[command]()) ? 0 : 1;
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exitCode = 1;
}
