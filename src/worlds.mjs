import { spawn } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";

const kinds = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

/** A world that is only files: serves a folder on a free port. */
export function folderWorld(folder) {
  const root = resolve(folder);

  return async () => {
    const server = createServer((request, response) => {
      const asked = join(root, decodeURIComponent(new URL(request.url, "http://film").pathname));
      const path = existsSync(asked) && statSync(asked).isDirectory() ? join(asked, "index.html") : asked;

      if (!`${path}${sep}`.startsWith(`${root}${sep}`) || !existsSync(path)) return response.writeHead(404).end();
      response.writeHead(200, { "content-type": kinds[extname(path)] ?? "application/octet-stream" });
      response.end(readFileSync(path));
    });

    await new Promise((listening) => server.listen(0, "127.0.0.1", listening));

    return {
      base: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise((done) => server.close(done)),
    };
  };
}

/** Starts your app with a command, waits until it answers, and stops it after the clips. */
export async function startedApp({ command, args = [], cwd, env = process.env, base, ready = "/", seconds = 90 }) {
  const app = spawn(command, args, { cwd, env, stdio: "ignore", detached: true });
  const ended = new Promise((done) => app.once("exit", done).once("error", done));
  const answers = () => fetch(new URL(ready, base)).then((one) => one.ok, () => false);

  async function close() {
    if (app.exitCode === null && app.pid) process.kill(-app.pid);
    await ended;
  }

  for (let turn = 0; turn < seconds * 2; turn += 1) {
    if (app.exitCode !== null || !app.pid) throw new Error(`${command} stopped before it answered at ${base}`);
    if (await answers()) return { base, close };
    await new Promise((later) => setTimeout(later, 500));
  }

  await close();
  throw new Error(`${base} did not answer in ${seconds} seconds`);
}
