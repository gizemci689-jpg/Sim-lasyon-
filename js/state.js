// Modüler Durum Yönetimi (CoreState & LocalStorage Kayıt Sistemi)
const SAVE_KEY_PREFIX = "turkiye_yasam_sim_v12_slot_";

export const DEFAULT_STATE = {
  slot: 1,
  day: 1,
  timeMinutes: 8 * 60 + 30, // 08:30
  season: "İlkbahar", // İlkbahar, Yaz, Sonbahar, Kış
  weather: "Güneşli", // Güneşli, Yağmurlu, Sisli
  graphicsQuality: "Yüksek", // Düşük, Orta, Yüksek
  cameraMode: "Takip", // Takip, Sinematik, Üst
  cash: 14500,
  bankBalance: 32000,
  loanDebt: 0,
  trafficFines: 0,
  hasLicense: false,
  licenseProgress: { theoryDone: false, driveDone: false },
  job: {
    role: "Çiftçi",
    rank: "Çırak",
    xp: 0,
    shiftCount: 0,
    businessOwned: false,
    businessName: "Anadolu Köy & Şehir İşletmesi"
  },
  needs: {
    hunger: 82,
    thirst: 78,
    energy: 88,
    hygiene: 85,
    happiness: 80
  },
  appearance: {
    hairStyle: "Kısa Klasik",
    beardStyle: "Kirli Sakal",
    hairColor: "#2b1d14"
  },
  inventory: {
    ekmek: 2,
    su: 2,
    cay: 1,
    bugday_tohum: 3,
    domates_tohum: 2,
    bugday: 0,
    domates: 0,
    ikinci_el_saat: 1,
    ikinci_el_kilim: 0
  },
  plots: [
    { id: 0, crop: null, stage: 0, watered: false, progress: 0 },
    { id: 1, crop: "bugday", stage: 1, watered: true, progress: 45 },
    { id: 2, crop: null, stage: 0, watered: false, progress: 0 },
    { id: 3, crop: "domates", stage: 2, watered: true, progress: 80 },
    { id: 4, crop: null, stage: 0, watered: false, progress: 0 },
    { id: 5, crop: null, stage: 0, watered: false, progress: 0 }
  ],
  animals: [
    { id: "inek1", name: "Sarıkız", type: "İnek", hunger: 75, affection: 60, adopted: false },
    { id: "koyun1", name: "Pamuk", type: "Koyun", hunger: 80, affection: 65, adopted: false },
    { id: "kopek1", name: "Karabaş", type: "Çoban Köpeği", hunger: 70, affection: 85, adopted: true }
  ],
  properties: {
    ownedHouses: ["Köy Evi"],
    activeHouse: "Köy Evi",
    furniture: ["Ahşap Sedir", "Bakır Sehpa"]
  },
  family: {
    maritalStatus: "Bekar",
    partnerName: null,
    homeRoutineNote: "Sabah kahvaltısı ve akşam aile sohbeti aktif"
  },
  vehicles: {
    owned: ["Tofaş Doğan SLX"],
    activeVehicle: "Tofaş Doğan SLX",
    color: "#e2e8f0",
    wheelStyle: "Klasik Jant",
    windowTint: "Açık",
    engineLevel: 1,
    fuel: 85,
    headlightsOn: true
  },
  activeDelivery: null,
  playerPos: { x: 0, y: 0, z: 18, yaw: 0 },
  inVehicle: false,
  vehiclePos: { x: 8, y: 0, z: 12, yaw: -0.5, speed: 0 }
};

export class CoreState {
  constructor() {
    this.data = this.loadSlot(1) || structuredClone(DEFAULT_STATE);
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) {
      fn(this.data);
    }
  }

  formatTime() {
    const mins = Math.floor(this.data.timeMinutes) % (24 * 60);
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  getPrayerPeriod() {
    const h = Math.floor((this.data.timeMinutes % 1440) / 60);
    if (h >= 5 && h < 7) return "Sabah Vakti";
    if (h >= 12 && h < 15) return "Öğle Vakti";
    if (h >= 15 && h < 18) return "İkindi Vakti";
    if (h >= 18 && h < 20) return "Akşam Vakti";
    if (h >= 20 && h < 23) return "Yatsı Vakti";
    return "Gece / Sükûnet Vakti";
  }

  addCash(amount) {
    this.data.cash = Math.max(0, Math.round(this.data.cash + amount));
    this.notify();
  }

  spendCash(amount) {
    if (this.data.cash < amount) return false;
    this.data.cash = Math.round(this.data.cash - amount);
    this.notify();
    return true;
  }

  gainXP(amount) {
    this.data.job.xp += amount;
    const ranks = ["Çırak", "Kalfa", "Usta", "Baş Usta", "İşletmeci"];
    const idx = Math.min(ranks.length - 1, Math.floor(this.data.job.xp / 100));
    this.data.job.rank = ranks[idx];
    this.notify();
  }

  advanceMinutes(deltaMinutes) {
    const prevDay = this.data.day;
    this.data.timeMinutes += deltaMinutes;
    while (this.data.timeMinutes >= 1440) {
      this.data.timeMinutes -= 1440;
      this.data.day += 1;
    }

    // İhtiyaçların zamanla azalması
    const factor = deltaMinutes / 10;
    this.data.needs.hunger = Math.max(0, this.data.needs.hunger - 0.55 * factor);
    this.data.needs.thirst = Math.max(0, this.data.needs.thirst - 0.75 * factor);
    this.data.needs.energy = Math.max(0, this.data.needs.energy - 0.45 * factor);
    this.data.needs.hygiene = Math.max(0, this.data.needs.hygiene - 0.35 * factor);

    // Ekin büyümesi
    for (const plot of this.data.plots) {
      if (plot.crop && plot.stage < 3) {
        const rate = plot.watered ? 2.4 * factor : 0.7 * factor;
        plot.progress = Math.min(100, plot.progress + rate);
        plot.stage = Math.min(3, Math.floor(plot.progress / 34) + 1);
      }
    }

    // Gün değişimi mevsim ve kredi faizi
    if (this.data.day !== prevDay) {
      const seasons = ["İlkbahar", "Yaz", "Sonbahar", "Kış"];
      this.data.season = seasons[(this.data.day - 1) % seasons.length];
      if (this.data.loanDebt > 0) {
        this.data.loanDebt = Math.round(this.data.loanDebt * 1.02);
      }
    }

    this.notify();
  }

  saveSlot(slotNum = this.data.slot) {
    this.data.slot = slotNum;
    try {
      localStorage.setItem(SAVE_KEY_PREFIX + slotNum, JSON.stringify(this.data));
      return true;
    } catch (err) {
      console.error("Kayıt hatası:", err);
      return false;
    }
  }

  loadSlot(slotNum = 1) {
    try {
      const raw = localStorage.getItem(SAVE_KEY_PREFIX + slotNum);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        needs: { ...DEFAULT_STATE.needs, ...(parsed.needs || {}) },
        inventory: { ...DEFAULT_STATE.inventory, ...(parsed.inventory || {}) },
        job: { ...DEFAULT_STATE.job, ...(parsed.job || {}) },
        vehicles: { ...DEFAULT_STATE.vehicles, ...(parsed.vehicles || {}) },
        properties: { ...DEFAULT_STATE.properties, ...(parsed.properties || {}) },
        family: { ...DEFAULT_STATE.family, ...(parsed.family || {}) }
      };
    } catch (err) {
      console.error("Yükleme hatası:", err);
      return null;
    }
  }

  resetNewGame(slotNum = this.data.slot) {
    this.data = structuredClone(DEFAULT_STATE);
    this.data.slot = slotNum;
    this.saveSlot(slotNum);
    this.notify();
  }
}
