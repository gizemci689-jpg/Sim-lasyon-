// Ekonomi, Bakkal, Berber, Dönerci, Banka/ATM, İkinci El & Galeri/Modifiye
export const GROCERY_ITEMS = [
  { id: "ekmek", name: "Taze Köy Ekmeği", price: 25, desc: "Açlık +22, envantere eklenir." },
  { id: "su", name: "Kaynak Suyu (1.5L)", price: 15, desc: "Susuzluk +28, envantere eklenir." },
  { id: "cay", name: "Rize Çayı & Şeker", price: 65, desc: "Mutluluk +14, Susuzluk +15." },
  { id: "bugday_tohum", name: "Buğday Tohumu", price: 45, desc: "Tarlaya buğday ekmek için." },
  { id: "domates_tohum", name: "Domates Fidesi", price: 55, desc: "Tarlaya domates ekmek için." }
];

export const BARBER_STYLES = {
  hair: ["Kısa Klasik", "Subay Traşı", "Modern Fade", "Uzun Dalgalı"],
  beard: ["Sakalsız", "Kirli Sakal", "Klasik Sakal", "Bıyıklı"],
  colors: [
    { name: "Kestane", hex: "#2b1d14" },
    { name: "Siyah", hex: "#111827" },
    { name: "Kumral", hex: "#6b4423" },
    { name: "Bakır", hex: "#9a3412" }
  ]
};

export const GALLERY_CARS = [
  { name: "Tofaş Doğan SLX", price: 185000, desc: "Klasik yerli efsane, kolay bakım." },
  { name: "Anadolu Sedan 1.6", price: 340000, desc: "Konforlu aile/şehir aracı." },
  { name: "Bosphorus SUV 4x4", price: 620000, desc: "Yüksek tork, arazi ve sahil sürüşü." }
];

export function isGroceryOpen(timeMinutes) {
  const hour = Math.floor((timeMinutes % 1440) / 60);
  return hour >= 7 && hour < 22;
}

export function buyGroceryItem(state, itemId, toast) {
  if (!isGroceryOpen(state.data.timeMinutes)) {
    toast("Köy Bakkalı şu an kapalı (Çalışma saatleri: 07:00 - 22:00).", "warn");
    return false;
  }
  const item = GROCERY_ITEMS.find((i) => i.id === itemId);
  if (!item) return false;
  if (!state.spendCash(item.price)) {
    toast("Yeterli nakit TL bulunmuyor.", "err");
    return false;
  }
  state.data.inventory[item.id] = (state.data.inventory[item.id] || 0) + 1;
  state.gainXP(8);
  toast(`${item.name} satın alındı (-${item.price}₺).`);
  return true;
}

export function useInventoryItem(state, itemId, toast) {
  const count = state.data.inventory[itemId] || 0;
  if (count <= 0) {
    toast("Envanterde bu üründen kalmadı.", "warn");
    return false;
  }
  state.data.inventory[itemId] = count - 1;
  if (itemId === "ekmek") {
    state.data.needs.hunger = Math.min(100, state.data.needs.hunger + 22);
    toast("Taze ekmek yedin. Açlık +22");
  } else if (itemId === "su") {
    state.data.needs.thirst = Math.min(100, state.data.needs.thirst + 28);
    toast("Kaynak suyu içtin. Susuzluk +28");
  } else if (itemId === "cay") {
    state.data.needs.thirst = Math.min(100, state.data.needs.thirst + 15);
    state.data.needs.happiness = Math.min(100, state.data.needs.happiness + 14);
    toast("Demli çay keyfi yaptın. Mutluluk +14");
  } else if (itemId === "bugday" || itemId === "domates") {
    const gain = itemId === "bugday" ? 90 : 120;
    state.addCash(gain);
    toast(`${itemId === "bugday" ? "Buğday" : "Domates"} satıldı (+${gain}₺).`);
  }
  state.notify();
  return true;
}

export function applyBarberService(state, hairStyle, beardStyle, hairColor, toast) {
  const fee = 250;
  if (!state.spendCash(fee)) {
    toast("Berber ücreti (250₺) için yeterli nakit yok.", "err");
    return false;
  }
  state.data.appearance.hairStyle = hairStyle;
  state.data.appearance.beardStyle = beardStyle;
  state.data.appearance.hairColor = hairColor;
  state.data.needs.hygiene = Math.min(100, state.data.needs.hygiene + 20);
  state.data.needs.happiness = Math.min(100, state.data.needs.happiness + 12);
  state.gainXP(15);
  toast(`Tıraş tamamlandı (${hairStyle}, ${beardStyle}) -250₺.`);
  return true;
}

export function orderDoner(state, opts, toast) {
  const basePrices = { "Et Döner": 220, "Tavuk Döner": 160 };
  const formatAdd = { "Dürüm": 20, "Ekmek Arası": 0, "Pilav Üstü": 45 };
  const total = (basePrices[opts.meat] || 180) + (formatAdd[opts.format] || 0);

  if (!state.spendCash(total)) {
    toast(`Sipariş tutarı (${total}₺) için nakit yetersiz.`, "err");
    return false;
  }

  state.advanceMinutes(15);
  state.data.needs.hunger = Math.min(100, state.data.needs.hunger + 42);
  state.data.needs.thirst = Math.min(100, state.data.needs.thirst - 6);
  state.data.needs.happiness = Math.min(100, state.data.needs.happiness + 18);
  state.gainXP(12);
  toast(`${opts.meat} (${opts.format}) afiyetle yendi (-${total}₺). Açlık +42`);
  return true;
}
