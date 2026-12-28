// Çiftçilik, Hayvan Bakımı, Cami/Vakit, Ehliyet/Ceza, AVM/Otobüs, Ev/Mobilya & Meslek
export function plantOrHarvestPlot(state, plotIndex, action, toast) {
  const plot = state.data.plots[plotIndex];
  if (!plot) return;

  if (action === "plant_wheat") {
    if (plot.crop) return toast("Bu parselde zaten ekin var.", "warn");
    if ((state.data.inventory.bugday_tohum || 0) <= 0) return toast("Buğday tohumun yok.", "warn");
    state.data.inventory.bugday_tohum -= 1;
    plot.crop = "bugday";
    plot.stage = 1;
    plot.progress = 15;
    plot.watered = false;
    toast("Parsel # " + (plotIndex + 1) + " için buğday ekildi.");
  } else if (action === "plant_tomato") {
    if (plot.crop) return toast("Bu parselde zaten ekin var.", "warn");
    if ((state.data.inventory.domates_tohum || 0) <= 0) return toast("Domates fiden yok.", "warn");
    state.data.inventory.domates_tohum -= 1;
    plot.crop = "domates";
    plot.stage = 1;
    plot.progress = 15;
    plot.watered = false;
    toast("Parsel #" + (plotIndex + 1) + " için domates fideleri dikildi.");
  } else if (action === "water") {
    if (!plot.crop) return toast("Sulamak için önce ekin ek.", "warn");
    plot.watered = true;
    plot.progress = Math.min(100, plot.progress + 20);
    plot.stage = Math.min(3, Math.floor(plot.progress / 34) + 1);
    state.data.needs.energy = Math.max(0, state.data.needs.energy - 5);
    toast("Parsel sulandı ve büyüme hızlandı.");
  } else if (action === "harvest") {
    if (!plot.crop || plot.stage < 3) return toast("Hasat için ürünün olgunlaşmasını bekle.", "warn");
    state.data.inventory[plot.crop] = (state.data.inventory[plot.crop] || 0) + 2;
    const label = plot.crop === "bugday" ? "Buğday" : "Domates";
    plot.crop = null;
    plot.stage = 0;
    plot.progress = 0;
    plot.watered = false;
    state.gainXP(20);
    toast(`2x ${label} hasat edildi!`);
  }
  state.notify();
}

export function careAnimal(state, animalId, careType, toast) {
  const animal = state.data.animals.find((a) => a.id === animalId);
  if (!animal) return;
  if (careType === "feed") {
    animal.hunger = Math.min(100, animal.hunger + 25);
    animal.affection = Math.min(100, animal.affection + 8);
    toast(`${animal.name} beslendi. Açlığı +25.`);
  } else if (careType === "pet") {
    animal.affection = Math.min(100, animal.affection + 15);
    state.data.needs.happiness = Math.min(100, state.data.needs.happiness + 8);
    toast(`${animal.name} ile ilgilenildi. Mutluluk +8.`);
  } else if (careType === "adopt") {
    animal.adopted = true;
    animal.affection = Math.min(100, animal.affection + 20);
    toast(`${animal.name} artık sahiplenilmiş dostun!`);
  }
  state.notify();
}
