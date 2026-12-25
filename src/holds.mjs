export const shortestHold = 0.6;

/** The part of a clip a shot shows: from the end of one named step to another. */
export function partOf(clip, shot) {
  const steps = clip.steps ?? [];
  const frameOf = (name) => steps.find((step) => step.name === name)?.frame;
  const first = frameOf(shot.after) ?? 0;
  const last = frameOf(shot.until) ?? clip.frames - 1;

  return {
    first,
    last,
    steps: steps.filter(({ name, frame }) => name !== shot.after && frame >= first && frame <= last),
    taps: (clip.taps ?? []).filter(({ at }) => at * clip.fps >= first && at * clip.fps <= last + 1),
  };
}

/**
 * How long the picture waits at each step. A film says it by the step's name (`holds`);
 * steps it leaves out share what is left of the scene.
 */
export function holdsOf(clip, shot, seconds) {
  const { first, last, steps } = partOf(clip, shot);
  const given = shot.holds ?? {};
  const free = steps.filter(({ name }) => given[name] === undefined);
  const moving = (last - first + 1) / clip.fps - (shot.from ?? 0);
  const said = steps.reduce((sum, { name }) => sum + (given[name] ?? 0), 0);
  const spare = seconds * (shot.speed ?? 1) - moving - said;
  const each = free.length > 0 ? Math.max(shortestHold, spare / free.length) : 0;

  return Object.fromEntries(steps.map(({ name }) => [name, given[name] ?? each]));
}

/** Which recorded frame to show at every moment, and when each click falls among them. */
export function laidOut(clip, shot, seconds) {
  const { first, last, steps, taps } = partOf(clip, shot);
  const holds = holdsOf(clip, shot, seconds);
  const waits = new Map();

  for (const { name, frame } of steps) waits.set(frame, (waits.get(frame) ?? 0) + holds[name]);

  const order = Array.from({ length: last - first + 1 }, (_, index) => first + index).flatMap(
    (frame) => Array(1 + Math.round((waits.get(frame) ?? 0) * clip.fps)).fill(frame),
  );
  const placed = (wanted) => {
    const place = order.findIndex((frame) => frame >= wanted);

    return (place < 0 ? order.length : place) / clip.fps;
  };

  return {
    order,
    taps: taps.map((tap) => ({ ...tap, at: placed(Math.round(tap.at * clip.fps)) })),
    steps: steps.map(({ name, frame }) => ({ name, at: placed(frame) })),
  };
}

export function holdProblemsOf(clip, shot, seconds) {
  const names = (clip.steps ?? []).map((step) => step.name);
  const asked = [...Object.keys(shot.holds ?? {}), shot.after, shot.until].filter(Boolean);
  const unknown = asked.filter((name) => !names.includes(name));

  if (unknown.length > 0) return unknown.map((name) => `${shot.clip} has no step "${name}"`);
  if (names.length === 0) return [];

  if (shot.cut) return [];

  const length = laidOut(clip, shot, seconds).order.length / clip.fps;
  const needed = (length - (shot.from ?? 0)) / (shot.speed ?? 1);

  return needed > seconds + 0.1
    ? [`${shot.clip} needs ${needed.toFixed(1)} s with its waits, has ${seconds}`]
    : [];
}
