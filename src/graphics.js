const lineUps = { tall: [3, 2, 3, 2], wide: [4, 3, 3] };

function card(picture, name) {
  const element = document.createElement("div");
  element.className = "card";
  const image = new Image();
  image.src = `${window.pictures}/${picture}.jpg`;
  element.append(image);
  if (name) {
    const label = document.createElement("span");
    label.textContent = name;
    element.append(label);
  }
  return element;
}

function put(element, { x, y, width, turn = 0, scale = 1, shown = 1 }) {
  element.style.width = `${width}px`;
  element.style.opacity = shown;
  element.style.transform = `translate(${x - width / 2}px, ${y - width * 0.625}px) rotate(${turn}deg) scale(${scale})`;
}

function wall(box, { pictures, dim = 0.7 }) {
  const across = wide ? 7 : 4;
  const width = innerWidth / (across - 1.1);
  const step = width * 1.05;
  const down = Math.ceil(innerHeight / (step * 1.25)) + 2;
  const cards = Array.from({ length: across * down }, (_, place) =>
    card(pictures[((place % across) * 3 + Math.floor(place / across) * 2) % pictures.length]),
  );
  box.append(...cards);
  box.style.setProperty("--dim", dim);
  box.classList.add("wall");
  return (since) => {
    box.style.transform = `rotate(-8deg) scale(${1.12 + since * 0.012})`;
    cards.forEach((one, place) => {
      const column = place % across;
      const row = Math.floor(place / across);
      const drift = (column % 2 ? -1 : 1) * since * 22 * unit;
      put(one, {
        x: innerWidth / 2 + (column - (across - 1) / 2) * step,
        y: innerHeight / 2 + (row - (down - 1) / 2) * step * 1.25 + drift,
        width,
        shown: easeOut((since + 0.5 - (column + row) * 0.05) / 0.5),
      });
    });
  };
}

function lineUp(box, { cards: given }) {
  const rows = wide ? lineUps.wide : lineUps.tall;
  const width = wide ? innerHeight * 0.205 : innerWidth * 0.238;
  const step = width * 1.09;
  const middle = wide
    ? { x: innerWidth * 0.28, y: innerHeight / 2 }
    : { x: innerWidth / 2, y: innerHeight * 0.6 };
  const cards = given.map(({ picture, name }) => card(picture, name[film.lang]));
  const places = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, index) => ({
      x: middle.x - (index - (count - 1) / 2) * step,
      y: middle.y + (row - (rows.length - 1) / 2) * step * 1.25,
    })),
  );
  box.append(...cards);
  return (since) =>
    cards.forEach((one, index) => {
      const place = places[index];
      const come = easeOut((since - 0.1 - index * 0.08) / 0.55);
      put(one, {
        x: middle.x + (place.x - middle.x) * (0.4 + 0.6 * come),
        y: place.y + (1 - come) * 160 * unit + Math.sin(since * 1.1 + index) * 5 * unit,
        width,
        turn: (1 - come) * (index % 2 ? 14 : -14),
        shown: come,
      });
    });
}

function shelves(box, { cards: given, rows: count = wide ? 4 : 5 }) {
  const width = wide ? innerHeight * 0.197 : innerWidth * 0.226;
  const step = width * 1.07;
  const each = Math.ceil(given.length / count);
  const middle = wide ? { x: innerWidth * 0.26, y: innerHeight / 2 } : { x: innerWidth / 2, y: innerHeight * 0.66 };
  const across = Math.ceil((wide ? innerWidth * 0.56 : innerWidth) / step) + 3;
  const cards = Array.from({ length: count * across }, (_, place) => {
    const row = Math.floor(place / across);
    const { picture, name } = given[(row * each + ((place % across) % each)) % given.length];
    return card(picture, name?.[film.lang]);
  });
  box.classList.add("shelves");
  box.append(...cards);
  return (since) =>
    cards.forEach((one, place) => {
      const row = Math.floor(place / across);
      const column = place % across;
      const slide = (row % 2 ? -1 : 1) * (since - 3) * 26 * unit + (row % 2 ? step / 2 : 0);
      const come = easeOut((since - 0.05 - row * 0.09 - column * 0.03) / 0.5);
      put(one, {
        x: middle.x + (column - (across - 1) / 2) * step + slide,
        y: middle.y + (row - (count - 1) / 2) * step * 1.25 + (1 - come) * 70 * unit,
        width,
        shown: come,
      });
    });
}

function climb(box, { cards: given }) {
  const width = wide ? innerHeight * 0.25 : innerWidth * 0.36;
  const from = wide ? { x: 0.075, y: 0.8 } : { x: 0.2, y: 0.8 };
  const to = wide ? { x: 0.47, y: 0.24 } : { x: 0.78, y: 0.43 };
  const cards = given.map(({ picture, name }) => card(picture, name?.[film.lang]));
  box.append(...cards);
  return (since) =>
    cards.forEach((one, index) => {
      const part = index / (cards.length - 1);
      const come = easeOut((since - 0.2 - index * 0.55) / 0.8);
      put(one, {
        x: innerWidth * (from.x + (to.x - from.x) * part),
        y: innerHeight * (from.y + (to.y - from.y) * part) + (1 - come) * 220 * unit,
        width,
        scale: 0.72 + 0.36 * part,
        turn: -5,
        shown: come,
      });
    });
}

function posters(box, { cards: given }) {
  const width = wide ? innerHeight * 0.33 : innerWidth * 0.4;
  const step = { x: width * 1.12, y: width * 1.42 };
  const middle = wide
    ? { x: innerWidth * 0.27, y: innerHeight * 0.48 }
    : { x: innerWidth / 2, y: innerHeight * 0.59 };
  const cards = given.map(({ picture, name }) => card(picture, name[film.lang]));
  box.classList.add("posters");
  box.append(...cards);
  return (since) =>
    cards.forEach((one, index) => {
      const column = index % 2;
      const come = easeOut((since - 0.1 - index * 0.18) / 0.55);
      put(one, {
        x: middle.x + (0.5 - column) * step.x,
        y: middle.y + (Math.floor(index / 2) - 0.5) * step.y + (1 - come) * 180 * unit,
        width,
        turn: (column ? -1 : 1) * (1.5 + (1 - come) * 10),
        shown: come,
      });
    });
}

const kinds = { wall, lineUp, climb, shelves, posters };
const drawn = new Map();

async function drawGraphic(scene, since, left) {
  const box = document.getElementById("graphic");
  if (box.dataset.scene !== scene.id) {
    box.replaceChildren();
    box.className = "";
    box.style.transform = "";
    box.dataset.scene = scene.id;
    drawn.delete(scene.id);
    if (scene.graphic) {
      drawn.set(scene.id, kinds[scene.graphic.kind](box, scene.graphic));
      await Promise.all([...box.querySelectorAll("img")].map((image) => image.decode()));
    }
  }
  drawn.get(scene.id)?.(since);
  box.style.opacity = scene.last ? 1 : 1 - easeInOut(1 - left / 0.22);
}

function drawCurtain(phone, curtain, since) {
  const box = phone.querySelector(".curtain");
  const at = curtain ? since - curtain.at : -1;
  box.style.display = at > -0.1 ? "" : "none";
  if (at <= -0.1) return;
  const close = easeInOut((at - 0.12) / 0.9);
  const [start, end] = box.querySelectorAll("div");
  start.style.transform = `translateX(${(close - 1) * 100}%)`;
  end.style.transform = `translateX(${(1 - close) * 100}%)`;
  box.querySelector("img").style.opacity = easeOut((at - 0.9) / 0.5);
  box.querySelector("i").style.opacity = at < 0 ? 0 : 1 - easeOut(at / 0.35);
}
