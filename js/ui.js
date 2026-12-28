// Arayüz (HUD, Minimap, Etkileşim Penceresi, Telefon/Harita/Ayarlar/Kayıt)
import {
  GROCERY_ITEMS,
  BARBER_STYLES,
  GALLERY_CARS,
  isGroceryOpen,
  buyGroceryItem,
  useInventoryItem,
  applyBarberService,
  orderDoner
} from "./economy-shops.js";
import { plantOrHarvestPlot, careAnimal } from "./life-career.js";

export class UIController {
  constructor(state, world, charVehicle, toastFn) {
    this.state = state;
    this.world = world;
    this.charVehicle = charVehicle;
    this.toast = toastFn;
    this.currentModal = null;
    this.activeTab = null;

    this.bindStaticButtons();
    this.state.subscribe(() => this.renderHUD());
    this.renderHUD();
  }

  bindStaticButtons() {
    document.getElementById("modal-close").addEventListener("click", () => this.closeModal());
    document.getElementById("modal-backdrop").addEventListener("click", (e) => {
      if (e.target.id === "modal-backdrop") this.closeModal();
    });

    document.getElementById("btn-phone").addEventListener("click", () => this.openModal("phone"));
    document.getElementById("btn-map").addEventListener("click", () => this.openModal("map"));
    document.getElementById("btn-inventory").addEventListener("click", () => this.openModal("inventory"));
    document.getElementById("btn-settings").addEventListener("click", () => this.openModal("settings"));
    document.getElementById("btn-save").addEventListener("click", () => {
      if (this.state.saveSlot(this.state.data.slot)) {
        this.toast(`Yuva ${this.state.data.slot} kaydedildi.`);
      }
    });

    document.getElementById("btn-vehicle").addEventListener("click", () => {
      this.charVehicle.toggleVehicle();
    });

    document.getElementById("btn-camera").addEventListener("click", () => {
      const modes = ["Takip", "Sinematik", "Üst"];
      const next = modes[(modes.indexOf(this.state.data.cameraMode) + 1) % modes.length];
      this.state.data.cameraMode = next;
      this.toast(`Kamera modu: ${next}`);
      this.renderHUD();
    });

    const promptBtn = document.getElementById("prompt-interact-btn");
    promptBtn.addEventListener("click", () => this.triggerNearbyInteraction());

    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyE") {
        if (this.currentModal) return;
        const near = this.world.getNearestInteractable(this.state.data.playerPos);
        if (near && !this.state.data.inVehicle) {
          this.openModal(near.id);
        } else {
          this.charVehicle.toggleVehicle();
        }
      } else if (e.code === "Escape" && this.currentModal) {
        this.closeModal();
      }
    });
  }

  triggerNearbyInteraction() {
    const near = this.world.getNearestInteractable(this.state.data.playerPos);
    if (near) {
      this.openModal(near.id);
    } else {
      this.charVehicle.toggleVehicle();
    }
  }

  renderHUD() {
    const d = this.state.data;
    document.getElementById("hud-day-time").textContent = `Gün ${d.day} • ${this.state.formatTime()}`;
    document.getElementById("hud-season-weather").textContent = `${d.season} • ${d.weather}`;
    document.getElementById("hud-cash").textContent = `${d.cash.toLocaleString("tr-TR")}₺`;
    document.getElementById("hud-bank").textContent = `${d.bankBalance.toLocaleString("tr-TR")}₺`;
    document.getElementById("hud-job").textContent = `${d.job.role} (${d.job.rank})`;
    document.getElementById("hud-cam").textContent = d.cameraMode;

    const needMap = [
      ["hunger", d.needs.hunger],
      ["thirst", d.needs.thirst],
      ["energy", d.needs.energy],
      ["hygiene", d.needs.hygiene],
      ["happiness", d.needs.happiness]
    ];
    for (const [key, val] of needMap) {
      const fill = document.getElementById(`need-${key}`);
      const txt = document.getElementById(`need-${key}-val`);
      if (fill && txt) {
        fill.style.width = `${Math.round(val)}%`;
        txt.textContent = `${Math.round(val)}`;
      }
    }

    // Araç HUD
    const vHud = document.getElementById("vehicle-hud");
    if (d.inVehicle) {
      vHud.style.display = "flex";
      const kmh = Math.round(Math.abs(d.vehiclePos.speed) * 3.6);
      document.getElementById("veh-speed").textContent = `${kmh} km/s`;
      document.getElementById("veh-name").textContent = d.vehicles.activeVehicle;
      document.getElementById("veh-fuel").textContent = `Yakıt: %${Math.round(d.vehicles.fuel)}`;
      document.getElementById("veh-light").textContent = `Far: ${d.vehicles.headlightsOn ? "Açık" : "Kapalı"}`;
    } else {
      vHud.style.display = "none";
    }

    // Etkileşim uyarısı
    const promptEl = document.getElementById("interaction-prompt");
    const promptLabel = document.getElementById("prompt-text");
    const near = !d.inVehicle ? this.world.getNearestInteractable(d.playerPos) : null;
    if (near) {
      promptEl.style.display = "flex";
      promptLabel.textContent = `[E] ${near.label}`;
    } else {
      promptEl.style.display = "none";
    }

    this.drawMinimap();
  }

  drawMinimap() {
    const canvas = document.getElementById("minimap-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#142218";
    ctx.fillRect(0, 0, w, h);

    // Deniz
    ctx.fillStyle = "#0e4d75";
    ctx.fillRect(0, 0, w * 0.42, h * 0.42);

    // Yollar
    ctx.fillStyle = "#475569";
    ctx.fillRect(w * 0.54, 0, 5, h);
    ctx.fillRect(0, h * 0.38, w * 0.78, 4);

    const toMap = (wx, wz) => ({
      mx: ((wx + 95) / 190) * w,
      my: ((wz + 95) / 190) * h
    });

    for (const item of this.world.interactables) {
      const p = toMap(item.x, item.z);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    const pPos = this.state.data.playerPos;
    const pp = toMap(pPos.x, pPos.z);
    ctx.fillStyle = "#f43f5e";
    ctx.beginPath();
    ctx.arc(pp.mx, pp.my, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  openModal(key, tab = null) {
    this.currentModal = key;
    this.activeTab = tab;
    document.getElementById("modal-backdrop").style.display = "flex";
    this.renderModalContent();
  }

  closeModal() {
    this.currentModal = null;
    this.activeTab = null;
    document.getElementById("modal-backdrop").style.display = "none";
  }

  renderModalContent() {
    const titleEl = document.getElementById("modal-title");
    const bodyEl = document.getElementById("modal-body");
    bodyEl.innerHTML = "";
    const d = this.state.data;

    if (this.currentModal === "grocery") {
      titleEl.textContent = `Köy Bakkalı — ${isGroceryOpen(d.timeMinutes) ? "Açık" : "Kapalı (07:00-22:00)"}`;
      const grid = document.createElement("div");
      grid.className = "grid-cards";
      for (const item of GROCERY_ITEMS) {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div>
            <div class="card-title">${item.name} (Stok/Adet: ${d.inventory[item.id] || 0})</div>
            <div class="card-desc">${item.desc}</div>
          </div>
          <div class="card-footer">
            <span class="price-tag">${item.price}₺</span>
            <button class="btn-action btn-gold">Satın Al</button>
          </div>
        `;
        card.querySelector("button").addEventListener("click", () => {
          buyGroceryItem(this.state, item.id, this.toast);
          this.renderModalContent();
        });
        grid.appendChild(card);
      }
      bodyEl.appendChild(grid);
    } else if (this.currentModal === "barber") {
      titleEl.textContent = "Berber & Kuaför Salonu (250₺)";
      const wrap = document.createElement("div");
      wrap.className = "card";
      wrap.innerHTML = `
        <div class="card-desc">Mevcut görünüm: <strong>${d.appearance.hairStyle}</strong> • <strong>${d.appearance.beardStyle}</strong></div>
        <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:8px;">
          <label>Saç Modeli:
            <select id="sel-hair">${BARBER_STYLES.hair.map((s) => `<option ${d.appearance.hairStyle === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>
          <label>Sakal / Bıyık:
            <select id="sel-beard">${BARBER_STYLES.beard.map((s) => `<option ${d.appearance.beardStyle === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>
          <label>Saç Rengi:
            <select id="sel-color">${BARBER_STYLES.colors.map((c) => `<option value="${c.hex}" ${d.appearance.hairColor === c.hex ? "selected" : ""}>${c.name}</option>`).join("")}</select>
          </label>
        </div>
        <div class="card-footer" style="margin-top:12px;">
          <span class="price-tag">250₺</span>
          <button class="btn-action btn-primary" id="btn-apply-barber">Tıraş Ol</button>
        </div>
      `;
      wrap.querySelector("#btn-apply-barber").addEventListener("click", () => {
        const h = wrap.querySelector("#sel-hair").value;
        const b = wrap.querySelector("#sel-beard").value;
        const col = wrap.querySelector("#sel-color").value;
        applyBarberService(this.state, h, b, col, this.toast);
        this.renderModalContent();
      });
      bodyEl.appendChild(wrap);
    } else if (this.currentModal === "doner") {
      titleEl.textContent = "Usta Dönerci & Lokanta";
      const box = document.createElement("div");
      box.className = "card";
      box.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; gap:12px;">
          <label>Döner Çeşidi:
            <select id="doner-meat">
              <option value="Et Döner">Et Döner (220₺)</option>
              <option value="Tavuk Döner">Tavuk Döner (160₺)</option>
            </select>
          </label>
          <label>Sunum:
            <select id="doner-format">
              <option value="Dürüm">Dürüm (+20₺)</option>
              <option value="Ekmek Arası">Ekmek Arası (+0₺)</option>
              <option value="Pilav Üstü">Pilav Üstü (+45₺)</option>
            </select>
          </label>
          <label>Sos & Malzeme:
            <select id="doner-sauce">
              <option>Acılı Sos + Soğan + Sumak</option>
              <option>Sarımsaklı + Yeşillik</option>
              <option>Sade</option>
            </select>
          </label>
        </div>
        <div class="card-footer" style="margin-top:12px;">
          <span class="card-desc">15 dk hazırlık & servis</span>
          <button class="btn-action btn-gold" id="btn-order-doner">Sipariş Ver & Ye</button>
        </div>
      `;
      box.querySelector("#btn-order-doner").addEventListener("click", () => {
        orderDoner(
          this.state,
          {
            meat: box.querySelector("#doner-meat").value,
            format: box.querySelector("#doner-format").value,
            sauce: box.querySelector("#doner-sauce").value
          },
          this.toast
        );
        this.renderModalContent();
      });
      bodyEl.appendChild(box);
    } else if (this.currentModal === "farm") {
      titleEl.textContent = "Tarla & Hayvan Barınağı";
      const grid = document.createElement("div");
      grid.className = "grid-cards";
      d.plots.forEach((plot, idx) => {
        const card = document.createElement("div");
        card.className = "card";
        const status = plot.crop
          ? `${plot.crop === "bugday" ? "Buğday" : "Domates"} • Aşama ${plot.stage}/3 (${Math.round(plot.progress)}%) • ${plot.watered ? "Sulanmış" : "Kuru"}`
          : "Boş Parsel";
        card.innerHTML = `
          <div>
            <div class="card-title">Parsel #${idx + 1}</div>
            <div class="card-desc">${status}</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <button class="btn-action" data-act="plant_wheat">Buğday Ek</button>
            <button class="btn-action" data-act="plant_tomato">Domates Ek</button>
            <button class="btn-action" data-act="water">Sula</button>
            <button class="btn-action btn-emerald" data-act="harvest">Hasat Et</button>
          </div>
        `;
        card.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => {
            plantOrHarvestPlot(this.state, idx, btn.dataset.act, this.toast);
            this.renderModalContent();
          });
        });
        grid.appendChild(card);
      });
      bodyEl.appendChild(grid);

      const animGrid = document.createElement("div");
      animGrid.className = "grid-cards";
      d.animals.forEach((an) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div>
            <div class="card-title">${an.name} (${an.type}) ${an.adopted ? "• Sahiplenildi" : ""}</div>
            <div class="card-desc">Açlık: %${an.hunger} • Yakınlık: %${an.affection}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn-action btn-gold" data-c="feed">Besle</button>
            <button class="btn-action" data-c="pet">Sev</button>
            <button class="btn-action btn-emerald" data-c="adopt">Sahiplen</button>
          </div>
        `;
        card.querySelectorAll("button").forEach((btn) => {
          btn.addEventListener("click", () => {
            careAnimal(this.state, an.id, btn.dataset.c, this.toast);
            this.renderModalContent();
          });
        });
        animGrid.appendChild(card);
      });
      bodyEl.appendChild(animGrid);
    } else if (this.currentModal === "bank") {
      titleEl.textContent = "Anadolu Bankası & ATM";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">
          Nakit: <strong>${d.cash.toLocaleString("tr-TR")}₺</strong> •
          Banka: <strong>${d.bankBalance.toLocaleString("tr-TR")}₺</strong> •
          Kredi Borcu: <strong>${d.loanDebt.toLocaleString("tr-TR")}₺</strong>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button class="btn-action btn-emerald" id="b-dep">+2.000₺ Yatır</button>
          <button class="btn-action" id="b-with">-2.000₺ Çek</button>
          <button class="btn-action btn-gold" id="b-loan">10.000₺ Kredi Çek</button>
          <button class="btn-action btn-primary" id="b-pay">Borç Öde (2.500₺)</button>
        </div>
      `;
      card.querySelector("#b-dep").addEventListener("click", () => {
        if (!this.state.spendCash(2000)) return this.toast("Yeterli nakit yok.", "err");
        d.bankBalance += 2000;
        this.toast("2.000₺ bankaya yatırıldı.");
        this.renderModalContent();
      });
      card.querySelector("#b-with").addEventListener("click", () => {
        if (d.bankBalance < 2000) return this.toast("Banka bakiyesi yetersiz.", "err");
        d.bankBalance -= 2000;
        this.state.addCash(2000);
        this.toast("2.000₺ nakit çekildi.");
        this.renderModalContent();
      });
      card.querySelector("#b-loan").addEventListener("click", () => {
        d.loanDebt += 10000;
        this.state.addCash(10000);
        this.toast("10.000₺ kredi hesabına geçti.", "warn");
        this.renderModalContent();
      });
      card.querySelector("#b-pay").addEventListener("click", () => {
        const amt = Math.min(2500, d.loanDebt);
        if (amt <= 0) return this.toast("Ödenecek kredi borcu yok.");
        if (!this.state.spendCash(amt)) return this.toast("Nakit yetersiz.", "err");
        d.loanDebt -= amt;
        this.toast(`${amt}₺ kredi borcu ödendi.`);
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "secondhand") {
      titleEl.textContent = "İkinci El & Pazarlık Tezgâhı";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">Antika Kilim (Pazarlık Fiyatı: ~850₺) • Saat Adedi: ${d.inventory.ikinci_el_saat || 0}</div>
        <div style="display:flex; gap:8px; margin-top:8px;">
          <button class="btn-action btn-gold" id="sh-buy">Kilim Al (850₺)</button>
          <button class="btn-action btn-emerald" id="sh-haggle">Pazarlıkla Al (680₺)</button>
          <button class="btn-action" id="sh-sell">Saat Sat (+500₺)</button>
        </div>
      `;
      card.querySelector("#sh-buy").addEventListener("click", () => {
        if (!this.state.spendCash(850)) return this.toast("Nakit yetersiz.", "err");
        d.inventory.ikinci_el_kilim = (d.inventory.ikinci_el_kilim || 0) + 1;
        this.toast("Antika kilim alındı (-850₺).");
        this.renderModalContent();
      });
      card.querySelector("#sh-haggle").addEventListener("click", () => {
        if (!this.state.spendCash(680)) return this.toast("Nakit yetersiz.", "err");
        d.inventory.ikinci_el_kilim = (d.inventory.ikinci_el_kilim || 0) + 1;
        this.state.gainXP(10);
        this.toast("Pazarlık başarılı! Kilim 680₺'ye alındı.");
        this.renderModalContent();
      });
      card.querySelector("#sh-sell").addEventListener("click", () => {
        if ((d.inventory.ikinci_el_saat || 0) <= 0) return this.toast("Satacak saatin yok.", "warn");
        d.inventory.ikinci_el_saat -= 1;
        this.state.addCash(500);
        this.toast("Saat satıldı (+500₺).");
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "mosque") {
      titleEl.textContent = `Mahalle Camii — ${this.state.getPrayerPeriod()}`;
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">Aktif vakit: <strong>${this.state.getPrayerPeriod()}</strong>. Sükûnet ve ziyaret etkileşimi huzur/mutluluk sağlar.</div>
        <div style="margin-top:10px;">
          <button class="btn-action btn-emerald" id="btn-mosque-visit">Ziyaret & Sükûnet (15 dk)</button>
        </div>
      `;
      card.querySelector("#btn-mosque-visit").addEventListener("click", () => {
        this.state.advanceMinutes(15);
        d.needs.happiness = Math.min(100, d.needs.happiness + 18);
        d.needs.hygiene = Math.min(100, d.needs.hygiene + 10);
        this.toast("Cami ziyareti tamamlandı. Mutluluk +18.");
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "license") {
      titleEl.textContent = "Ehliyet Kursu & Trafik Cezaları";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">
          Ehliyet Durumu: <strong>${d.hasLicense ? "Ehliyetli" : "Ehliyetsiz"}</strong> •
          Teorik: ${d.licenseProgress.theoryDone ? "Tamam" : "Bekliyor"} •
          Direksiyon: ${d.licenseProgress.driveDone ? "Tamam" : "Bekliyor"} •
          Ödenmemiş Ceza: <strong>${d.trafficFines}₺</strong>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button class="btn-action" id="lic-theory">Teorik Sınav (500₺)</button>
          <button class="btn-action btn-gold" id="lic-drive">Direksiyon Sınavı (750₺)</button>
          <button class="btn-action btn-primary" id="lic-pay">Cezaları Öde (${d.trafficFines}₺)</button>
        </div>
      `;
      card.querySelector("#lic-theory").addEventListener("click", () => {
        if (!this.state.spendCash(500)) return this.toast("500₺ gerekli.", "err");
        d.licenseProgress.theoryDone = true;
        this.toast("Teorik sınav geçildi!");
        this.renderModalContent();
      });
      card.querySelector("#lic-drive").addEventListener("click", () => {
        if (!d.licenseProgress.theoryDone) return this.toast("Önce teorik sınavı geç.", "warn");
        if (!this.state.spendCash(750)) return this.toast("750₺ gerekli.", "err");
        d.licenseProgress.driveDone = true;
        d.hasLicense = true;
        this.state.gainXP(25);
        this.toast("Direksiyon sınavı tamamlandı! Ehliyetin verildi.");
        this.renderModalContent();
      });
      card.querySelector("#lic-pay").addEventListener("click", () => {
        if (d.trafficFines <= 0) return this.toast("Ödenecek ceza yok.");
        if (!this.state.spendCash(d.trafficFines)) return this.toast("Nakit yetersiz.", "err");
        d.trafficFines = 0;
        this.toast("Tüm trafik cezaları ödendi.");
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "mall") {
      titleEl.textContent = "Şehir AVM & Otobüs Durağı";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">AVM mağazaları, kafe/sinema ve şehir otobüs durağı erişimi.</div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button class="btn-action btn-gold" id="mall-coffee">AVM Kafe & Sinema (180₺)</button>
          <button class="btn-action btn-emerald" id="bus-village">Otobüsle Köye Dön (40₺)</button>
          <button class="btn-action" id="bus-coast">Otobüsle Sahil Yoluna Git (40₺)</button>
        </div>
      `;
      card.querySelector("#mall-coffee").addEventListener("click", () => {
        if (!this.state.spendCash(180)) return this.toast("180₺ gerekli.", "err");
        d.needs.happiness = Math.min(100, d.needs.happiness + 24);
        d.needs.energy = Math.min(100, d.needs.energy + 10);
        this.state.advanceMinutes(30);
        this.toast("AVM'de keyifli vakit geçirdin. Mutluluk +24.");
        this.renderModalContent();
      });
      card.querySelector("#bus-village").addEventListener("click", () => {
        if (!this.state.spendCash(40)) return this.toast("40₺ bilet ücreti gerekli.", "err");
        this.charVehicle.playerGroup.position.set(0, 0, 18);
        this.toast("Otobüsle köy merkezine geldin.");
        this.closeModal();
      });
      card.querySelector("#bus-coast").addEventListener("click", () => {
        if (!this.state.spendCash(40)) return this.toast("40₺ bilet ücreti gerekli.", "err");
        this.charVehicle.playerGroup.position.set(-28, 0, -45);
        this.toast("Otobüsle sahil/Boğaz hattına ulaştın.");
        this.closeModal();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "garage") {
      titleEl.textContent = "Oto Galeri & Modifiye Garajı";
      const grid = document.createElement("div");
      grid.className = "grid-cards";
      for (const c of GALLERY_CARS) {
        const owned = d.vehicles.owned.includes(c.name);
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div>
            <div class="card-title">${c.name}</div>
            <div class="card-desc">${c.desc}</div>
          </div>
          <div class="card-footer">
            <span class="price-tag">${owned ? "Sahip Olunan" : c.price.toLocaleString("tr-TR") + "₺"}</span>
            <button class="btn-action btn-gold">${owned ? "Aktif Yap" : "Satın Al"}</button>
          </div>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (owned) {
            d.vehicles.activeVehicle = c.name;
            this.toast(`${c.name} aktif araç seçildi.`);
          } else {
            if (!this.state.spendCash(c.price)) return this.toast("Bakiye yetersiz.", "err");
            d.vehicles.owned.push(c.name);
            d.vehicles.activeVehicle = c.name;
            this.toast(`${c.name} satın alındı!`);
          }
          this.renderModalContent();
        });
        grid.appendChild(card);
      }
      bodyEl.appendChild(grid);

      const modCard = document.createElement("div");
      modCard.className = "card";
      modCard.innerHTML = `
        <div class="card-title">Modifiye & Yakıt (Aktif: ${d.vehicles.activeVehicle} • Motor Sv.${d.vehicles.engineLevel})</div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
          <button class="btn-action" data-col="#ef4444">Kırmızı Boya (600₺)</button>
          <button class="btn-action" data-col="#1d4ed8">Mavi Boya (600₺)</button>
          <button class="btn-action" data-col="#f8fafc">Beyaz Boya (600₺)</button>
          <button class="btn-action btn-gold" id="mod-engine">Motor Yükselt (1.500₺)</button>
          <button class="btn-action btn-emerald" id="mod-fuel">Tam Depo Yakıt (300₺)</button>
        </div>
      `;
      modCard.querySelectorAll("button[data-col]").forEach((b) => {
        b.addEventListener("click", () => {
          if (!this.state.spendCash(600)) return this.toast("600₺ gerekli.", "err");
          d.vehicles.color = b.dataset.col;
          this.charVehicle.syncAppearance();
          this.toast("Araç boyası güncellendi.");
        });
      });
      modCard.querySelector("#mod-engine").addEventListener("click", () => {
        if (!this.state.spendCash(1500)) return this.toast("1.500₺ gerekli.", "err");
        d.vehicles.engineLevel += 1;
        this.toast(`Motor seviyesi ${d.vehicles.engineLevel} oldu!`);
        this.renderModalContent();
      });
      modCard.querySelector("#mod-fuel").addEventListener("click", () => {
        if (!this.state.spendCash(300)) return this.toast("300₺ gerekli.", "err");
        d.vehicles.fuel = 100;
        this.toast("Yakıt deposu %100 dolduruldu.");
        this.renderModalContent();
      });
      bodyEl.appendChild(modCard);
    } else if (this.currentModal === "home") {
      titleEl.textContent = "Evim — Dinlenme, Mobilya & Aile Yaşamı";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">
          Aktif Ev: <strong>${d.properties.activeHouse}</strong> •
          İlişki: <strong>${d.family.maritalStatus}</strong> •
          Mobilyalar: <strong>${d.properties.furniture.join(", ")}</strong>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button class="btn-action btn-emerald" id="home-sleep">Yatağa Gir & Uyu (Sabaha Kadar)</button>
          <button class="btn-action" id="home-shower">Duş Al & Hijyen (+30)</button>
          <button class="btn-action btn-gold" id="home-furn">Halı / Koltuk Ekle (900₺)</button>
          <button class="btn-action" id="home-villa">Köşk / Villa Al (25.000₺)</button>
        </div>
      `;
      card.querySelector("#home-sleep").addEventListener("click", () => {
        d.needs.energy = 100;
        d.needs.hunger = Math.max(25, d.needs.hunger - 12);
        d.timeMinutes = 7 * 60;
        d.day += 1;
        this.toast("İyi uykular! Yeni güne enerjik başladın.");
        this.renderModalContent();
      });
      card.querySelector("#home-shower").addEventListener("click", () => {
        d.needs.hygiene = 100;
        this.state.advanceMinutes(15);
        this.toast("Duş alındı, hijyen %100.");
        this.renderModalContent();
      });
      card.querySelector("#home-furn").addEventListener("click", () => {
        if (!this.state.spendCash(900)) return this.toast("900₺ gerekli.", "err");
        d.properties.furniture.push("Modern Köşe Takımı");
        d.needs.happiness = Math.min(100, d.needs.happiness + 15);
        this.toast("Evinize yeni mobilya eklendi.");
        this.renderModalContent();
      });
      card.querySelector("#home-villa").addEventListener("click", () => {
        if (d.properties.ownedHouses.includes("Sahil Villası")) return this.toast("Sahil Villası zaten sende.");
        if (!this.state.spendCash(25000)) return this.toast("25.000₺ nakit gerekli.", "err");
        d.properties.ownedHouses.push("Sahil Villası");
        d.properties.activeHouse = "Sahil Villası";
        this.toast("Sahil Villası tapusu alındı!");
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "career") {
      titleEl.textContent = "Meslek Yükselme & İşletme Yönetimi";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">
          Meslek: <strong>${d.job.role}</strong> • Rütbe: <strong>${d.job.rank}</strong> • XP: <strong>${d.job.xp}</strong>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
          <button class="btn-action btn-emerald" id="job-shift">Vardiya Çalış (+850₺, +25 XP)</button>
          <button class="btn-action btn-gold" id="job-biz">Kendi İşletmeni Kur (12.000₺)</button>
          <select id="job-role-sel">
            <option ${d.job.role === "Çiftçi" ? "selected" : ""}>Çiftçi</option>
            <option ${d.job.role === "Usta Şoför" ? "selected" : ""}>Usta Şoför</option>
            <option ${d.job.role === "Esnaf" ? "selected" : ""}>Esnaf</option>
          </select>
        </div>
      `;
      card.querySelector("#job-shift").addEventListener("click", () => {
        this.state.addCash(850);
        d.job.shiftCount += 1;
        this.state.gainXP(25);
        this.state.advanceMinutes(60);
        d.needs.energy = Math.max(0, d.needs.energy - 18);
        this.toast("Vardiya tamamlandı! +850₺ kazandın.");
        this.renderModalContent();
      });
      card.querySelector("#job-biz").addEventListener("click", () => {
        if (d.job.businessOwned) return this.toast("Zaten işletmen var! Günlük gelir aktif.");
        if (!this.state.spendCash(12000)) return this.toast("12.000₺ gerekli.", "err");
        d.job.businessOwned = true;
        d.job.rank = "İşletmeci";
        this.toast("Kendi işletmeni açtın!");
        this.renderModalContent();
      });
      card.querySelector("#job-role-sel").addEventListener("change", (e) => {
        d.job.role = e.target.value;
        this.toast(`Yeni meslek: ${d.job.role}`);
      });
      bodyEl.appendChild(card);
    } else if (this.currentModal === "inventory") {
      titleEl.textContent = "Envanter & Eşyalar";
      const grid = document.createElement("div");
      grid.className = "grid-cards";
      const labels = {
        ekmek: "Taze Köy Ekmeği",
        su: "Kaynak Suyu",
        cay: "Rize Çayı",
        bugday_tohum: "Buğday Tohumu",
        domates_tohum: "Domates Fidesi",
        bugday: "Hasat Buğday (Satış: 90₺)",
        domates: "Hasat Domates (Satış: 120₺)",
        ikinci_el_saat: "İkinci El Saat (Satış: 500₺)",
        ikinci_el_kilim: "Antika Kilim"
      };
      for (const [k, v] of Object.entries(d.inventory)) {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div>
            <div class="card-title">${labels[k] || k}</div>
            <div class="card-desc">Adet: <strong>${v}</strong></div>
          </div>
          <div>
            <button class="btn-action btn-emerald" ${v <= 0 ? "disabled" : ""}>Kullan / Sat</button>
          </div>
        `;
        card.querySelector("button").addEventListener("click", () => {
          useInventoryItem(this.state, k, this.toast);
          this.renderModalContent();
        });
        grid.appendChild(card);
      }
      bodyEl.appendChild(grid);
    } else if (this.currentModal === "map") {
      titleEl.textContent = "Bölge Rehberi & Hızlı Konum";
      const grid = document.createElement("div");
      grid.className = "grid-cards";
      for (const item of this.world.interactables) {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <div>
            <div class="card-title">${item.label}</div>
            <div class="card-desc">Koordinat: (${Math.round(item.x)}, ${Math.round(item.z)})</div>
          </div>
          <div><button class="btn-action btn-gold">Konuma Git</button></div>
        `;
        card.querySelector("button").addEventListener("click", () => {
          if (d.inVehicle) {
            this.charVehicle.vehicleGroup.position.set(item.x, 0, item.z);
          } else {
            this.charVehicle.playerGroup.position.set(item.x, 0, item.z);
          }
          this.toast(`${item.label} konumuna geçildi.`);
          this.closeModal();
        });
        grid.appendChild(card);
      }
      bodyEl.appendChild(grid);
    } else if (this.currentModal === "phone") {
      titleEl.textContent = "Akıllı Telefon — Durum & Görevler";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div class="card-desc">
          Gün: <strong>${d.day}</strong> • Saat: <strong>${this.state.formatTime()}</strong> • Mevsim: <strong>${d.season}</strong><br>
          Nakit: <strong>${d.cash.toLocaleString("tr-TR")}₺</strong> • Banka: <strong>${d.bankBalance.toLocaleString("tr-TR")}₺</strong> • Borç: <strong>${d.loanDebt.toLocaleString("tr-TR")}₺</strong><br>
          Meslek: <strong>${d.job.role} (${d.job.rank})</strong> • Ehliyet: <strong>${d.hasLicense ? "Var" : "Yok"}</strong><br>
          Evler: <strong>${d.properties.ownedHouses.join(", ")}</strong> • Araçlar: <strong>${d.vehicles.owned.join(", ")}</strong>
        </div>
      `;
      bodyEl.appendChild(card);
    } else if (this.currentModal === "settings") {
      titleEl.textContent = "Ayarlar, Hava/Mevsim & Kayıt Yuvaları";
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; gap:12px;">
          <label>Hava Durumu:
            <select id="set-weather">
              <option ${d.weather === "Güneşli" ? "selected" : ""}>Güneşli</option>
              <option ${d.weather === "Yağmurlu" ? "selected" : ""}>Yağmurlu</option>
              <option ${d.weather === "Sisli" ? "selected" : ""}>Sisli</option>
            </select>
          </label>
          <label>Mevsim:
            <select id="set-season">
              <option ${d.season === "İlkbahar" ? "selected" : ""}>İlkbahar</option>
              <option ${d.season === "Yaz" ? "selected" : ""}>Yaz</option>
              <option ${d.season === "Sonbahar" ? "selected" : ""}>Sonbahar</option>
              <option ${d.season === "Kış" ? "selected" : ""}>Kış</option>
            </select>
          </label>
          <label>Grafik Kalitesi:
            <select id="set-quality">
              <option ${d.graphicsQuality === "Düşük" ? "selected" : ""}>Düşük</option>
              <option ${d.graphicsQuality === "Orta" ? "selected" : ""}>Orta</option>
              <option ${d.graphicsQuality === "Yüksek" ? "selected" : ""}>Yüksek</option>
            </select>
          </label>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">
          <button class="btn-action btn-emerald" id="slot-save-1">Yuva 1 Kaydet</button>
          <button class="btn-action" id="slot-load-1">Yuva 1 Yükle</button>
          <button class="btn-action btn-gold" id="slot-save-2">Yuva 2 Kaydet</button>
          <button class="btn-action" id="slot-load-2">Yuva 2 Yükle</button>
          <button class="btn-action btn-primary" id="slot-reset">Yeni Oyun Başlat</button>
        </div>
      `;
      card.querySelector("#set-weather").addEventListener("change", (e) => {
        d.weather = e.target.value;
        this.renderHUD();
      });
      card.querySelector("#set-season").addEventListener("change", (e) => {
        d.season = e.target.value;
        this.renderHUD();
      });
      card.querySelector("#set-quality").addEventListener("change", (e) => {
        d.graphicsQuality = e.target.value;
        this.toast(`Grafik kalitesi: ${d.graphicsQuality}`);
      });
      card.querySelector("#slot-save-1").addEventListener("click", () => {
        this.state.saveSlot(1);
        this.toast("Yuva 1 kaydedildi.");
      });
      card.querySelector("#slot-load-1").addEventListener("click", () => {
        const loaded = this.state.loadSlot(1);
        if (loaded) {
          this.state.data = loaded;
          this.state.notify();
          this.toast("Yuva 1 yüklendi.");
        } else {
          this.toast("Yuva 1 kaydı bulunamadı.", "warn");
        }
      });
      card.querySelector("#slot-save-2").addEventListener("click", () => {
        this.state.saveSlot(2);
        this.toast("Yuva 2 kaydedildi.");
      });
      card.querySelector("#slot-load-2").addEventListener("click", () => {
        const loaded = this.state.loadSlot(2);
        if (loaded) {
          this.state.data = loaded;
          this.state.notify();
          this.toast("Yuva 2 yüklendi.");
        } else {
          this.toast("Yuva 2 kaydı bulunamadı.", "warn");
        }
      });
      card.querySelector("#slot-reset").addEventListener("click", () => {
        this.state.resetNewGame(1);
        this.toast("Yeni oyun başlatıldı.");
        this.renderModalContent();
      });
      bodyEl.appendChild(card);
    }
  }
}
