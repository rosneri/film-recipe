const body = document.body;
const line = document.getElementById("line");
const kicker = document.getElementById("kicker");
const mark = document.getElementById("mark");
const note = document.getElementById("note");
const words = document.getElementById("words");
const phonesBox = document.getElementById("phones");
const film = window.film;
const theme = window.theme;
const rightToLeft = ["ar", "fa", "he", "ur"].includes(film.lang);
const wide = innerWidth > innerHeight;
const unit = Math.min(innerWidth / 1920, innerHeight / 1080) * (wide ? 1 : 1.35);
const pictures = new Map();
const clamp = (value) => Math.min(1, Math.max(0, value));
const easeOut = (value) => 1 - (1 - clamp(value)) ** 3;
const easeInOut = (value) => {
  const x = clamp(value);
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};

body.style.setProperty("--u", `${unit}px`);
body.classList.add(wide ? "wide" : "tall");
document.documentElement.dir = rightToLeft ? "rtl" : "ltr";
document.documentElement.lang = film.lang;
for (const [name, value] of Object.entries(theme.colors ?? {})) body.style.setProperty(`--${name}`, value);
body.style.setProperty("--bar", `${(100 * theme.statusBar).toFixed(3)}%`);
if (theme.logo) mark.querySelector("img").src = theme.logo;
else mark.remove();

for (const [part, font] of Object.entries({ title: theme.title, text: theme.text })) {
  if (!font) continue;
  body.style.setProperty(`--${part}-font`, `"${font.family}", system-ui, sans-serif`);
  if (font.weight) body.style.setProperty(`--${part}-weight`, font.weight);
  if (font.file) document.fonts.add(new FontFace(font.family, `url("${font.file}")`, { weight: String(font.weight ?? 400) }));
}

const phones = [0, 1].map(() => {
  const phone = document.createElement("div");
  phone.className = "phone";
  phone.innerHTML =
    '<div class="glass"><div class="bar"><span>9:41</span><i></i></div><div class="screen"><canvas></canvas><div class="light"></div><div class="tap"></div></div><div class="island"></div><div class="curtain"><div></div><div></div><img alt="" /><i></i></div></div>';
  for (const half of phone.querySelectorAll(".curtain div"))
    half.style.backgroundImage = `url("${window.pictures}/curtain.png")`;
  phone.querySelector(".curtain img").src = `${window.pictures}/wording.png`;
  phonesBox.append(phone);
  return phone;
});

async function picture(url) {
  if (!pictures.has(url)) {
    const image = new Image();
    image.src = url;
    pictures.set(
      url,
      image.decode().then(() => image),
    );
    if (pictures.size > 12) pictures.delete(pictures.keys().next().value);
  }
  return pictures.get(url);
}

function placeOf(count, index) {
  if (wide) {
    const height = innerHeight * (count === 2 ? 0.8 : 0.9);
    const step = height * 0.53;
    const centre = innerWidth * (rightToLeft ? 0.27 : 0.73);
    return { height, x: centre + (index - (count - 1) / 2) * step, y: innerHeight / 2 };
  }
  const height = innerHeight * (count === 2 ? 0.52 : 0.69);
  const x = innerWidth / 2 + (index - (count - 1) / 2) * height * 0.5;
  return { height, x, y: innerHeight * 0.595 };
}

async function drawPhone(phone, shot, before, count, index, since, left, opening) {
  const clip = window.clips[shot.clip];
  const at = (shot.from ?? 0) + since * (shot.speed ?? 1);
  const { order, taps } = shot.laid;
  const frame = order[Math.min(order.length - 1, Math.max(0, Math.round(at * clip.fps)))];
  const image = await picture(`${clip.url}/${String(frame).padStart(5, "0")}.jpg`);
  const canvas = phone.querySelector("canvas");
  if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
  }
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  phone.classList.toggle("web", clip.source === "web");
  if (clip.source === "web") {
    phone.querySelector(".bar span").textContent = shot.clock ?? "9:41";
    const [red, green, blue] = pen.getImageData(4, 4, 1, 1).data;
    const light = red * 0.299 + green * 0.587 + blue * 0.114 > 150;
    phone.querySelector(".bar").style.background = `rgb(${red} ${green} ${blue})`;
    phone.style.setProperty("--bar-ink", light ? "#111" : "#fff");
  }

  drawCurtain(phone, shot.curtain, since);

  const { height, x, y } = placeOf(count, index);
  const enter = shot.stay ? 1 : easeOut((since + opening) / 0.4);
  const leave = shot.hold ? 0 : easeInOut(1 - left / 0.22);
  const focus = shot.focus?.only === (wide ? "tall" : "wide") ? undefined : shot.focus;
  const near = focus ? easeInOut((since - (focus.at ?? 0.5)) / 0.7) : 0;
  const scale = 1 + near * ((focus?.scale ?? 1) - 1);
  const towards = near * (0.5 - (focus?.y ?? 0.5)) * height * scale;
  const dy = wide ? towards : Math.max(towards, ((scale - 1) * height) / 2);
  const dx = near * (0.5 - (focus?.x ?? 0.5)) * height * 0.4745 * scale;
  phone.style.setProperty("--h", `${height}px`);
  phone.style.opacity = enter * (1 - leave);
  phone.style.transform = `translate(${x - height * 0.23725 + dx}px, ${y - height / 2 + dy + (1 - enter) * 90 * unit}px) scale(${scale})`;

  drawLight(phone.querySelector(".light"), shot.light, shot.stay ? before?.light : undefined, since);
  drawTap(phone.querySelector(".tap"), taps, at);
}

function drawLight(mark, light, before, since) {
  mark.style.opacity = 0;
  if (!light) return;
  const near = easeInOut((since - (light.at ?? 0)) / 0.5);
  const from = before ?? light;
  const top = from.top + near * (light.top - from.top);
  const bottom = from.bottom + near * (light.bottom - from.bottom);
  const side = light.side ?? 0.06;
  mark.style.opacity = before ? 1 : near;
  mark.style.inset = `${top * 100}% ${side * 100}% ${(1 - bottom) * 100}%`;
}

const closing = 0.45;
const ripple = 0.35;

function drawTap(mark, taps, at) {
  const press = taps.findLast((one) => at > one.at - closing);
  const lasts = press?.to?.seconds ?? 0;
  mark.style.opacity = 0;
  if (!press || at > press.at + lasts + ripple) return;
  const close = easeOut((at - press.at + closing) / 0.3);
  const travel = press.to ? easeInOut((at - press.at) / lasts) : 0;
  const after = clamp((at - press.at - lasts) / ripple);
  mark.style.opacity = close * (1 - after);
  mark.style.left = `${(press.x + travel * ((press.to?.x ?? press.x) - press.x)) * 100}%`;
  mark.style.top = `${(press.y + travel * ((press.to?.y ?? press.y) - press.y)) * 100}%`;
  mark.style.transform = `translate(-50%, -50%) scale(${1.5 - 0.6 * close + 0.9 * easeOut(after)})`;
}

/** The first frame is what other apps show as the film's picture, so the first scene starts already open. */
const opened = 2;

window.seek = async (time) => {
  let start = 0;
  let scene = film.scenes.at(-1);
  let before;
  for (const one of film.scenes) {
    if (time < start + one.seconds) {
      scene = one;
      break;
    }
    if (one !== film.scenes.at(-1)) {
      start += one.seconds;
      before = one;
    }
  }
  const opening = scene === film.scenes[0] ? opened : 0;
  const since = time - start;
  const left = scene.seconds - since;
  const shots = scene.shots ?? [];
  const beside = ["lineUp", "climb", "shelves", "posters"].includes(scene.graphic?.kind);
  body.classList.toggle("alone", shots.length === 0 && !beside);
  await drawGraphic(scene, since + opening, left);
  await Promise.all(
    phones.map((phone, index) => {
      phone.style.display = shots[index] ? "" : "none";
      return shots[index] ? drawPhone(phone, shots[index], before?.shots?.[index], shots.length, index, since, left, opening) : null;
    }),
  );
  line.textContent = scene.caption[film.lang];
  line.style.setProperty(
    "--line",
    scene.size ?? (shots.length === 0 && !beside ? 112 : wide ? 92 : 94),
  );
  kicker.textContent = scene.kicker?.[film.lang] ?? "";
  kicker.style.display = scene.kicker ? "" : "none";
  note.textContent = theme.note?.[film.lang] ?? "";
  note.style.display = scene.example ? "" : "none";
  const come = easeOut((since + opening - 0.1) / 0.35);
  const shown = come * (scene.last ? 1 : 1 - easeInOut(1 - left / 0.2));
  words.style.opacity = shown;
  words.style.transform = `translateY(${(1 - come) * 36 * unit}px)`;
  mark.style.display = scene.last ? "" : "none";
  mark.style.opacity = easeOut((since - 0.5) / 0.6);
  mark.style.bottom = wide ? "16%" : "26%";
  document.getElementById("glow").style.transform =
    `translate(${Math.sin(time / 5) * 4}%, ${Math.cos(time / 7) * 3}%)`;
};
