// Ana Giriş Noktası — Three.js PBR Sahne, Oyun Döngüsü ve Modül Bağlantıları
import * as THREE from "three";
import { CoreState } from "./state.js";
import { WorldEnvironment } from "./world.js";
import { CharacterAndVehicle } from "./player-vehicle.js";
import { UIController } from "./ui.js";

function showToast(message, type = "info") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast ${type === "warn" ? "warn" : type === "err" ? "err" : ""}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function init() {
  const state = new CoreState();
  const canvas = document.getElementById("game-canvas");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 260);

  const world = new WorldEnvironment(scene, state);
  const charVehicle = new CharacterAndVehicle(scene, camera, state, showToast);
  const ui = new UIController(state, world, charVehicle, showToast);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let lastTime = performance.now();
  let clockAccum = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    // Grafik kalitesi ayarını uygula
    const ratio =
      state.data.graphicsQuality === "Düşük"
        ? 1
        : state.data.graphicsQuality === "Orta"
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2);
    if (renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
    }

    charVehicle.update(dt);
    world.update(dt, state.data.playerPos);

    // Oyun saati akışı (her 1.5 gerçek saniyede ~1 oyun dakikası)
    clockAccum += dt;
    if (clockAccum >= 1.5) {
      clockAccum -= 1.5;
      state.advanceMinutes(1);
    }

    ui.renderHUD();
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
  showToast("Türkiye Yaşam Simülatörü v12 hazır! E ile etkileşime gir veya araca bin.");
}

window.addEventListener("DOMContentLoaded", init);
