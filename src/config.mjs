import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ownRequire = createRequire(import.meta.url);

export async function readConfig(path = "film.config.mjs") {
  const file = resolve(path);

  if (!existsSync(file)) throw new Error(`No config at ${file}. Pass --config <file>`);

  const config = (await import(pathToFileURL(file).href)).default;
  const folder = dirname(file);
  const placed = (one) => (!one || isAbsolute(one) ? one : join(folder, one));

  return {
    lang: "en",
    worlds: {},
    people: {},
    ...config,
    folder,
    clips: placed(config.clips ?? "clips"),
    footage: placed(config.footage ?? "footage"),
    out: placed(config.out ?? "out"),
    screen: { width: 390, height: 844, statusBar: 47, scale: 3, ...config.screen },
    theme: themeOf(config.theme ?? {}, placed),
  };
}

function themeOf(theme, placed) {
  const fontOf = (font) => font && { ...font, file: placed(font.file) };

  return {
    ...theme,
    title: fontOf(theme.title),
    text: fontOf(theme.text),
    logo: placed(theme.logo),
  };
}

/** Playwright is the project's own, so its version and its browser always match. */
export function chromiumOf(config) {
  const theirs = createRequire(join(config.folder, "film.config.mjs"));

  for (const [from, name] of [
    [theirs, "@playwright/test"],
    [theirs, "playwright"],
    [ownRequire, "@playwright/test"],
    [ownRequire, "playwright"],
  ]) {
    try {
      return from(name).chromium;
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }

  throw new Error("Install Playwright beside your config: npm install -D @playwright/test");
}

export function launchOptions(lang) {
  const chosen = process.env.FILM_CHROMIUM;

  return {
    ...(chosen ? { executablePath: chosen } : {}),
    env: { ...process.env, LANGUAGE: lang },
  };
}
