import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromiumOf, launchOptions } from "./config.mjs";
import { deviceOf, take } from "./take.mjs";

export async function readClipScripts(config) {
  const files = readdirSync(config.clips).filter((name) => name.endsWith(".mjs"));

  return Promise.all(
    files.map(async (name) => ({
      name: name.slice(0, -4),
      ...(await import(pathToFileURL(join(config.clips, name)).href)).default,
    })),
  );
}

async function signedIn({ browser, config, base, who, lang }) {
  const person = config.people[who];

  if (!person) throw new Error(`The config has no person "${who}"`);

  const context = await browser.newContext(deviceOf({ ...config, lang }));

  try {
    await config.prepare?.({ context, base, lang });
    await person({ page: await context.newPage(), context, base, lang });

    return await context.storageState();
  } catch (error) {
    throw new Error(`${who} could not sign in: ${error.message.split("\n")[0]}`, { cause: error });
  } finally {
    await context.close();
  }
}

export async function record({ config, names, lang, together }) {
  const all = await readClipScripts(config);
  const unknown = names.filter((name) => !all.some((clip) => clip.name === name));

  if (unknown.length > 0)
    throw new Error(`No clip ${unknown.join(", ")}. There are: ${all.map((one) => one.name).join(" ")}`);

  const clips = all.filter(({ name }) => names.length === 0 || names.includes(name));
  const browser = await chromiumOf(config).launch(launchOptions(lang));
  const began = Date.now();
  const taken = [];

  mkdirSync(config.footage, { recursive: true });

  try {
    for (const world of new Set(clips.map((clip) => clip.world))) {
      if (!config.worlds[world]) throw new Error(`The config has no world "${world}"`);

      const { base, close } = await config.worlds[world]({ lang });

      try {
        const waiting = clips.filter((clip) => clip.world === world);
        const states = {};

        for (const who of new Set(waiting.flatMap((clip) => clip.as ?? [])))
          states[who] = await signedIn({ browser, config, base, who, lang });

        const crew = Array.from({ length: together }, async () => {
          for (let clip = waiting.shift(); clip; clip = waiting.shift())
            taken.push(await filmed({ browser, config, base, state: states[clip.as], lang, clip }));
        });

        await Promise.all(crew);
      } finally {
        await close?.();
      }
    }
  } finally {
    await browser.close();
  }

  const seconds = Math.round((Date.now() - began) / 1000);
  const run = { at: new Date(began).toISOString(), lang, seconds, clips: taken };

  writeFileSync(join(config.footage, "run.json"), JSON.stringify(run, undefined, 2));
  console.log(`${taken.filter((one) => !one.error).length} of ${taken.length} clips in ${seconds} s`);

  return taken.every((one) => !one.error);
}

async function filmed(options) {
  const { name } = options.clip;
  const started = Date.now();

  try {
    const { frames, fps, steps } = await take({ ...options, out: options.config.footage });
    const spent = Math.round((Date.now() - started) / 1000);
    const said = steps.map((step) => step.name).join(" · ");

    console.log(`✓ ${name}: ${(frames / fps).toFixed(1)} s of film in ${spent} s. ${said}`);

    return { name, seconds: frames / fps, spent, steps };
  } catch (error) {
    console.log(`✗ ${name}: ${error.message.split("\n")[0]} (see ${name}-failed.jpg)`);

    return { name, error: error.message };
  }
}

export const allButOne = Math.max(1, availableParallelism() - 1);
