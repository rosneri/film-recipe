export default {
  world: "shop",
  start: "/",
  async run({ page, step, tap, scroll, shown }) {
    await shown(page.getByRole("button", { name: /Boston fern/ }));
    await step("the list");
    await scroll(170, 0.8);
    await step("all the plants");
    await scroll(-170, 0.7);
    await tap(page.getByRole("button", { name: /Boston fern/ }));
    await step("the fern opens");
    await tap(page.getByRole("button", { name: "Water it" }), page.getByText("Watered today"));
    await step("watered");
  },
};
