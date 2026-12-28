// Karakter Hareketi, Sinematik Kamera ve Araç Sürüş Fiziği
import * as THREE from "three";

export class CharacterAndVehicle {
  constructor(scene, camera, state, onToast) {
    this.scene = scene;
    this.camera = camera;
    this.state = state;
    this.onToast = onToast;

    this.keys = new Set();
    this.joystickVec = { x: 0, y: 0 };
    this.camYaw = 0;
    this.camPitch = 0.36;
    this.camDist = 9.5;
    this.velY = 0;
    this.grounded = true;
    this.isDragging = false;
    this.lastPointer = { x: 0, y: 0 };

    this.buildPlayerMesh();
    this.buildVehicleMesh();
    this.bindInputs();
  }

  buildPlayerMesh() {
    this.playerGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: "#1e3a8a", roughness: 0.65 });
    const skinMat = new THREE.MeshStandardMaterial({ color: "#f1c27d", roughness: 0.55 });
    this.hairMat = new THREE.MeshStandardMaterial({ color: this.state.data.appearance.hairColor, roughness: 0.7 });

    this.torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 1.15, 12), bodyMat);
    this.torso.position.y = 0.98;
    this.torso.castShadow = true;

    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 14), skinMat);
    this.head.position.y = 1.82;
    this.head.castShadow = true;

    this.hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      this.hairMat
    );
    this.hairCap.position.y = 1.86;

    this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.24), bodyMat);
    this.leftLeg.position.set(-0.16, 0.33, 0);
    this.leftLeg.castShadow = true;

    this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.24), bodyMat);
    this.rightLeg.position.set(0.16, 0.33, 0);
    this.rightLeg.castShadow = true;

    this.playerGroup.add(this.torso, this.head, this.hairCap, this.leftLeg, this.rightLeg);
    this.playerGroup.position.set(
      this.state.data.playerPos.x,
      this.state.data.playerPos.y,
      this.state.data.playerPos.z
    );
    this.scene.add(this.playerGroup);
  }

  buildVehicleMesh() {
    this.vehicleGroup = new THREE.Group();
    const vData = this.state.data.vehicles;

    this.carBodyMat = new THREE.MeshStandardMaterial({
      color: vData.color,
      roughness: 0.28,
      metalness: 0.62
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: "#0f172a",
      roughness: 0.12,
      metalness: 0.85
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.85 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.85, 4.2), this.carBodyMat);
    chassis.position.y = 0.72;
    chassis.castShadow = true;

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 2.1), glassMat);
    cabin.position.set(0, 1.45, -0.2);
    cabin.castShadow = true;

    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelOffsets = [
      [-1.08, 0.42, 1.3],
      [1.08, 0.42, 1.3],
      [-1.08, 0.42, -1.3],
      [1.08, 0.42, -1.3]
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, wy, wz);
      w.castShadow = true;
      this.vehicleGroup.add(w);
    }

    this.vehicleGroup.add(chassis, cabin);
    this.vehicleGroup.position.set(
      vData.x ?? this.state.data.vehiclePos.x,
      0,
      vData.z ?? this.state.data.vehiclePos.z
    );
    this.vehicleGroup.rotation.y = this.state.data.vehiclePos.yaw || 0;
    this.scene.add(this.vehicleGroup);
  }

  syncAppearance() {
    this.hairMat.color.set(this.state.data.appearance.hairColor);
    this.carBodyMat.color.set(this.state.data.vehicles.color);
  }

  bindInputs() {
    window.addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      if (e.code === "KeyF" && this.state.data.inVehicle) {
        this.state.data.vehicles.headlightsOn = !this.state.data.vehicles.headlightsOn;
        this.onToast(`Farlar ${this.state.data.vehicles.headlightsOn ? "açıldı" : "kapatıldı"}.`);
      }
    });

    window.addEventListener("keyup", (e) => this.keys.delete(e.code));

    const canvas = document.getElementById("game-canvas");
    canvas.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#joystick-zone")) return;
      this.isDragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.camYaw -= dx * 0.006;
      this.camPitch = Math.max(0.12, Math.min(1.15, this.camPitch + dy * 0.005));
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
    });

    // Dokunmatik joystick
    const zone = document.getElementById("joystick-zone");
    const knob = document.getElementById("joystick-knob");
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (isTouch) zone.style.display = "block";

    let activeTouchId = null;
    zone.addEventListener("touchstart", (e) => {
      const t = e.changedTouches[0];
      activeTouchId = t.identifier;
    });

    zone.addEventListener("touchmove", (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === activeTouchId) {
          const rect = zone.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const maxR = 36;
          let dx = t.clientX - cx;
          let dy = t.clientY - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > maxR) {
            dx = (dx / dist) * maxR;
            dy = (dy / dist) * maxR;
          }
          knob.style.left = `${33 + dx}px`;
          knob.style.top = `${33 + dy}px`;
          this.joystickVec.x = dx / maxR;
          this.joystickVec.y = dy / maxR;
        }
      }
    });

    const resetStick = () => {
      activeTouchId = null;
      knob.style.left = "33px";
      knob.style.top = "33px";
      this.joystickVec = { x: 0, y: 0 };
    };
    zone.addEventListener("touchend", resetStick);
    zone.addEventListener("touchcancel", resetStick);
  }

  toggleVehicle() {
    if (!this.state.data.inVehicle) {
      const dist = Math.hypot(
        this.playerGroup.position.x - this.vehicleGroup.position.x,
        this.playerGroup.position.z - this.vehicleGroup.position.z
      );
      if (dist > 5.5) {
        this.onToast("Araca binmek için biraz daha yaklaş.", "warn");
        return;
      }
      if (this.state.data.vehicles.fuel <= 0) {
        this.onToast("Araçta yakıt bitti! Galeri veya bakkaldan yakıt/destek al.", "err");
        return;
      }
      this.state.data.inVehicle = true;
      this.playerGroup.visible = false;
      this.onToast(`${this.state.data.vehicles.activeVehicle} içine bindin. WASD ile sür, E ile in.`);
    } else {
      this.state.data.inVehicle = false;
      this.state.data.vehiclePos.speed = 0;
      this.playerGroup.visible = true;
      this.playerGroup.position.set(
        this.vehicleGroup.position.x + 2.4,
        0,
        this.vehicleGroup.position.z
      );
      this.onToast("Araçtan indin.");
    }
    this.state.notify();
  }

  update(dt) {
    this.syncAppearance();

    if (this.state.data.inVehicle) {
      this.updateVehicle(dt);
    } else {
      this.updatePlayer(dt);
    }

    this.updateCamera(dt);
  }

  updatePlayer(dt) {
    let moveForward = 0;
    let moveRight = 0;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveForward += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveForward -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveRight += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveRight -= 1;

    moveForward -= this.joystickVec.y;
    moveRight += this.joystickVec.x;

    const len = Math.hypot(moveForward, moveRight);
    if (len > 1) {
      moveForward /= len;
      moveRight /= len;
    }

    const sprinting = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const speed = sprinting ? 10.5 : 6.2;

    if (len > 0.05) {
      const forwardVec = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      const rightVec = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

      const dir = new THREE.Vector3()
        .addScaledVector(forwardVec, moveForward)
        .addScaledVector(rightVec, moveRight)
        .normalize();

      this.playerGroup.position.x = Math.max(-95, Math.min(95, this.playerGroup.position.x + dir.x * speed * dt));
      this.playerGroup.position.z = Math.max(-95, Math.min(95, this.playerGroup.position.z + dir.z * speed * dt));

      const targetYaw = Math.atan2(dir.x, dir.z);
      this.playerGroup.rotation.y = targetYaw;

      const swing = Math.sin(performance.now() * 0.012) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    } else {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
    }

    if (this.keys.has("Space") && this.grounded) {
      this.velY = 7.2;
      this.grounded = false;
    }

    this.velY -= 18.5 * dt;
    this.playerGroup.position.y += this.velY * dt;
    if (this.playerGroup.position.y <= 0) {
      this.playerGroup.position.y = 0;
      this.velY = 0;
      this.grounded = true;
    }

    this.state.data.playerPos = {
      x: Number(this.playerGroup.position.x.toFixed(2)),
      y: Number(this.playerGroup.position.y.toFixed(2)),
      z: Number(this.playerGroup.position.z.toFixed(2)),
      yaw: Number(this.playerGroup.rotation.y.toFixed(2))
    };
  }

  updateVehicle(dt) {
    const vData = this.state.data.vehicles;
    const vPos = this.state.data.vehiclePos;

    let throttle = 0;
    let steer = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) throttle += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) throttle -= 0.7;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) steer += 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) steer -= 1;

    throttle -= this.joystickVec.y;
    steer -= this.joystickVec.x;

    const maxSpeed = 24 + vData.engineLevel * 4;
    if (throttle !== 0) {
      vPos.speed += throttle * 22 * dt;
      vData.fuel = Math.max(0, vData.fuel - Math.abs(throttle) * 0.35 * dt);
      if (vData.fuel <= 0) {
        this.state.data.inVehicle = false;
        this.playerGroup.visible = true;
        this.playerGroup.position.set(this.vehicleGroup.position.x + 2.2, 0, this.vehicleGroup.position.z);
        this.onToast("Yakıt bitti! Araç durdu.", "warn");
        return;
      }
    } else {
      vPos.speed *= Math.pow(0.25, dt);
    }

    vPos.speed = Math.max(-10, Math.min(maxSpeed, vPos.speed));

    if (Math.abs(vPos.speed) > 0.35) {
      const turnDir = vPos.speed >= 0 ? 1 : -1;
      vPos.yaw += steer * 1.85 * turnDir * dt;
    }

    this.vehicleGroup.rotation.y = vPos.yaw;
    this.vehicleGroup.position.x = Math.max(
      -90,
      Math.min(90, this.vehicleGroup.position.x + Math.sin(vPos.yaw) * vPos.speed * dt)
    );
    this.vehicleGroup.position.z = Math.max(
      -90,
      Math.min(90, this.vehicleGroup.position.z + Math.cos(vPos.yaw) * vPos.speed * dt)
    );

    vPos.x = Number(this.vehicleGroup.position.x.toFixed(2));
    vPos.z = Number(this.vehicleGroup.position.z.toFixed(2));
    this.playerGroup.position.copy(this.vehicleGroup.position);

    // Hız sınırı kontrolü (şehiriçi/köy limiti: 18 m/s ~ 65 km/s)
    const kmh = Math.abs(vPos.speed) * 3.6;
    if (kmh > 95 && Math.random() < dt * 0.4) {
      this.state.data.trafficFines += 450;
      this.onToast("Hız sınırını aştın! 450₺ trafik cezası yazıldı.", "warn");
    }
  }

  updateCamera(dt) {
    const targetPos = this.state.data.inVehicle ? this.vehicleGroup.position : this.playerGroup.position;
    const mode = this.state.data.cameraMode;

    if (mode === "Sinematik") {
      this.camYaw += dt * 0.22;
    }

    const dist = mode === "Üst" ? 18 : this.camDist;
    const pitch = mode === "Üst" ? 1.15 : this.camPitch;

    const desiredX = targetPos.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist;
    const desiredY = targetPos.y + Math.sin(pitch) * dist + 1.4;
    const desiredZ = targetPos.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist;

    this.camera.position.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), 1 - Math.exp(-8 * dt));
    this.camera.lookAt(targetPos.x, targetPos.y + 1.3, targetPos.z);
  }
}
