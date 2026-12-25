const plants = [
  { name: "Boston fern", place: "Kitchen window", dry: true, colors: ["#3c7a3f", "#a7cf7a"] },
  { name: "Snake plant", place: "Hallway", dry: false, colors: ["#2c5a4b", "#c9d98a"] },
  { name: "Peace lily", place: "Bedroom", dry: true, colors: ["#4f8a63", "#eef3dc"] },
  { name: "Rubber plant", place: "Living room", dry: false, colors: ["#40312c", "#6f8f55"] },
  { name: "Basil", place: "Balcony", dry: false, colors: ["#4d9a3a", "#d5ec9c"] },
  { name: "String of pearls", place: "Bookshelf", dry: false, colors: ["#5c9270", "#cfe6c8"] },
  { name: "Monstera", place: "Studio", dry: false, colors: ["#1f5a3a", "#7fb069"] },
];
const sheet = document.querySelector("#sheet");
const water = document.querySelector("#water");

document.querySelector("#plants").append(
  ...plants.map((plant) => {
    const row = document.createElement("button");
    row.className = `plant${plant.dry ? " dry" : ""}`;
    row.innerHTML = `<div class="leaf" style="--one:${plant.colors[0]};--two:${plant.colors[1]}"></div>
      <div><b>${plant.name}</b><span>${plant.dry ? "Needs water today" : plant.place}</span></div>`;
    row.onclick = () => open(plant);
    return row;
  }),
);

function open(plant) {
  sheet.querySelector("h1").textContent = plant.name;
  sheet.querySelector("p").textContent = plant.place;
  sheet.querySelector(".leaf").style.cssText = `--one:${plant.colors[0]};--two:${plant.colors[1]}`;
  sheet.querySelectorAll(".week i").forEach((day, index) => (day.className = index % 3 === 0 && index < 6 ? "wet" : ""));
  sheet.classList.add("open");
  sheet.setAttribute("aria-hidden", "false");
}

water.onclick = () => {
  water.textContent = "Saving…";
  setTimeout(() => {
    water.textContent = "Watered today";
    water.classList.add("done");
    sheet.querySelector(".week i:last-child").className = "wet";
    document.querySelector("#today").textContent = "1 to water today";
  }, 700);
};
