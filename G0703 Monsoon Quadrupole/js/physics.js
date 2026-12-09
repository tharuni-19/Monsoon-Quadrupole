(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x:
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
      y:
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
    };
  }

  function buildLaneGeometry(laneDef) {
    const pts = laneDef.points;
    const dense = [];
    const subSteps = 28;

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < subSteps; s++) {
        dense.push(catmullRom(p0, p1, p2, p3, s / subSteps));
      }
    }
    dense.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });

    // Cumulative arc length
    const cumLen = [0];
    for (let i = 1; i < dense.length; i++) {
      const dx = dense[i].x - dense[i - 1].x;
      const dy = dense[i].y - dense[i - 1].y;
      cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
    }
    const totalLength = cumLen[cumLen.length - 1];

    // Re-sample evenly at ~220 points
    const sampleCount = 220;
    const samples = [];
    let cursor = 0;
    for (let i = 0; i <= sampleCount; i++) {
      const targetS = (i / sampleCount) * totalLength;
      while (cursor < cumLen.length - 2 && cumLen[cursor + 1] < targetS) {
        cursor++;
      }
      const segLen = Math.max(1e-5, cumLen[cursor + 1] - cumLen[cursor]);
      const alpha = (targetS - cumLen[cursor]) / segLen;
      const x = lerp(dense[cursor].x, dense[cursor + 1].x, alpha);
      const y = lerp(dense[cursor].y, dense[cursor + 1].y, alpha);
      samples.push({ x, y, s: targetS, sNorm: i / sampleCount });
    }

    // Compute tangents, normals, curvature, and halfWidth
    for (let i = 0; i < samples.length; i++) {
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(samples.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.max(1e-5, Math.hypot(dx, dy));
      samples[i].tx = dx / len;
      samples[i].ty = dy / len;
      samples[i].nx = -samples[i].ty;
      samples[i].ny = samples[i].tx;

      // Half-width with optional bottleneck
      let hw = laneDef.halfWidth;
      if (laneDef.bottleneck) {
        const { sMin, sMax, minHalfWidth } = laneDef.bottleneck;
        const sn = samples[i].sNorm;
        if (sn >= sMin && sn <= sMax) {
          const u = (sn - sMin) / (sMax - sMin);
          const bell = Math.sin(u * Math.PI);
          hw = lerp(hw, minHalfWidth, bell * bell);
        }
      }
      samples[i].halfWidth = hw;
    }

    for (let i = 0; i < samples.length; i++) {
      const prev = samples[Math.max(0, i - 2)];
      const next = samples[Math.min(samples.length - 1, i + 2)];
      const ds = Math.max(1, next.s - prev.s);
      const a1 = Math.atan2(prev.ty, prev.tx);
      const a2 = Math.atan2(next.ty, next.tx);
      let dAngle = a2 - a1;
      while (dAngle > Math.PI) dAngle -= Math.PI * 2;
      while (dAngle < -Math.PI) dAngle += Math.PI * 2;
      samples[i].curvature = dAngle / ds;
    }

    return {
      id: laneDef.id,
      label: laneDef.label,
      totalLength,
      samples,
      endPoint: samples[samples.length - 1],
      startPoint: samples[0]
    };
  }

  function sampleLaneAtDist(laneGeom, dist) {
    const clamped = clamp(dist, 0, laneGeom.totalLength);
    const ratio = clamped / laneGeom.totalLength;
    const fIdx = ratio * (laneGeom.samples.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(laneGeom.samples.length - 1, i0 + 1);
    const t = fIdx - i0;
    const a = laneGeom.samples[i0];
    const b = laneGeom.samples[i1];

    const tx = lerp(a.tx, b.tx, t);
    const ty = lerp(a.ty, b.ty, t);
    const tLen = Math.max(1e-5, Math.hypot(tx, ty));
    const utx = tx / tLen;
    const uty = ty / tLen;

    return {
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      tx: utx,
      ty: uty,
      nx: -uty,
      ny: utx,
      curvature: lerp(a.curvature, b.curvature, t),
      halfWidth: lerp(a.halfWidth, b.halfWidth, t),
      sNorm: lerp(a.sNorm, b.sNorm, t)
    };
  }

  class PhysicsSimulation {
    constructor(levelDef, callbacks) {
      this.level = levelDef;
      this.callbacks = callbacks || {};
      this.lanes = levelDef.lanes.map(buildLaneGeometry);

      this.quadrupoles = levelDef.quadrupoles.map((q) => ({
        ...q,
        polarity: q.initialPolarity,
        submerged: false,
        pulseAnim: 0,
        lastToggleTime: -10,
        holdTime: 0
      }));

      this.runoffs = (levelDef.runoffs || []).map((r) => {
        let rx = r.x;
        let ry = r.y;
        if (typeof r.sNorm === 'number') {
          const lane = this.lanes[r.laneIndex || 0];
          const sample = sampleLaneAtDist(lane, r.sNorm * lane.totalLength);
          const off = r.bankOffset !== undefined ? r.bankOffset : (r.side || 1) * sample.halfWidth * 1.12;
          rx = sample.x + sample.nx * off;
          ry = sample.y + sample.ny * off;
        }
        return {
          ...r,
          x: rx,
          y: ry,
          state: 'idle',
          progress: 0,
          curX: rx,
          curY: ry
        };
      });

      this.ions = [];
      this.particles = [];
      this.popups = [];

      this.elapsed = 0;
      this.spawnTimer = 0.65; // First ion arrives quickly
      this.splitterTarget = 0;
      this.spillwayDiverted = false;

      this.focusedCount = 0;
      this.lostCount = 0;
      this.laneCaptured = new Array(this.lanes.length).fill(0);
      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.resonanceHits = 0;

      this.waterY = levelDef.tideLowY;
      this.tidePhase = 'calm'; // 'calm' | 'rising' | 'crest' | 'draining'
      this.tideRemaining = levelDef.tidePeriod;
      this.warnedThisCycle = false;

      this.status = 'playing'; // 'playing' | 'won' | 'lost'
      this.endReason = '';
      this.nextIonId = 1;
    }

    toggleQuadrupole(index) {
      const q = this.quadrupoles[index];
      if (!q || this.status !== 'playing') return false;
      if (q.submerged) {
        this.spawnPopup(q.leverX, q.leverY - 26, 'SUBMERGED!', '#ff5b6e');
        if (this.callbacks.onBlocked) this.callbacks.onBlocked();
        return false;
      }
      q.polarity *= -1;
      q.pulseAnim = 1.0;
      q.lastToggleTime = this.elapsed;
      q.holdTime = 0;

      // Apply crisp alternating-gradient focusing kick to ions inside this quadrupole
      for (const ion of this.ions) {
        if (q.laneIndex !== 'all' && q.laneIndex !== ion.laneIndex) continue;
        const d = Math.hypot(ion.x - q.x, ion.y - q.y);
        if (d <= q.radius) {
          if (q.polarity > 0) {
            ion.vn *= 0.62;
          } else {
            ion.vz *= 0.58;
          }
        }
      }

      if (this.callbacks.onToggle) this.callbacks.onToggle(q.polarity);
      return true;
    }

    alternateAllDry() {
      if (this.status !== 'playing') return 0;
      let toggled = 0;
      for (let i = 0; i < this.quadrupoles.length; i++) {
        if (!this.quadrupoles[i].submerged) {
          if (this.toggleQuadrupole(i)) toggled++;
        }
      }
      return toggled;
    }

    toggleGateControl() {
      if (this.status !== 'playing') return false;
      if (this.level.hasSplitter) {
        this.splitterTarget = (this.splitterTarget + 1) % this.lanes.length;
        this.spawnPopup(
          this.level.splitterX,
          this.level.splitterY - 34,
          `ROUTE -> ${this.lanes[this.splitterTarget].label}`,
          '#2de2e6'
        );
        if (this.callbacks.onToggle) this.callbacks.onToggle(1);
        return true;
      }
      if (this.level.hasSpillway) {
        this.spillwayDiverted = !this.spillwayDiverted;
        this.spawnPopup(
          this.level.spillwayX,
          this.level.spillwayY - 34,
          this.spillwayDiverted ? 'SPILLWAY DIVERTED' : 'SPILLWAY NORMAL',
          '#ffb74d'
        );
        if (this.callbacks.onToggle) this.callbacks.onToggle(-1);
        return true;
      }
      return false;
    }

    spawnIon() {
      const laneIdx = this.level.hasSplitter ? this.splitterTarget : 0;
      if (this.level.hasSplitter) {
        this.splitterTarget = (this.splitterTarget + 1) % this.lanes.length;
      }

      const laneGeom = this.lanes[laneIdx];
      const start = sampleLaneAtDist(laneGeom, 0);
      const initOffsetN = (Math.random() - 0.5) * laneGeom.samples[0].halfWidth * 0.45;
      const initOffsetZ = (Math.random() - 0.5) * 0.35;

      const ion = {
        id: this.nextIonId++,
        laneIndex: laneIdx,
        dist: 0,
        sNorm: 0,
        n: initOffsetN,
        vn: (Math.random() - 0.5) * 18,
        z: initOffsetZ,
        vz: (Math.random() - 0.5) * 0.25,
        x: start.x + start.nx * initOffsetN,
        y: start.y + start.ny * initOffsetN,
        phaseSeed: Math.random() * Math.PI * 2,
        resonanceTime: 0,
        trail: []
      };
      this.ions.push(ion);
    }

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 2.5 + Math.random() * 3.5,
          color
        });
      }
    }

    spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: -34,
        text,
        color,
        life: 1.05,
        maxLife: 1.05
      });
    }

    updateTide(dt) {
      const period = this.level.tidePeriod; // 10.0s
      const crestDur = this.level.tideCrestDuration;
      const cycleT = this.elapsed % period;
      const riseStart = period - crestDur - 1.3;
      const crestStart = period - crestDur;

      if (cycleT < 0.7 && this.elapsed > 2.0) {
        // Brief drain right after the 10s mark
        const u = cycleT / 0.7;
        this.waterY = lerp(this.level.tidePeakY, this.level.tideLowY, smoothstep(0, 1, u));
        this.tidePhase = 'draining';
        this.warnedThisCycle = false;
      } else if (cycleT < riseStart) {
        this.waterY = this.level.tideLowY;
        this.tidePhase = 'calm';
        this.warnedThisCycle = false;
      } else if (cycleT < crestStart) {
        const u = (cycleT - riseStart) / (crestStart - riseStart);
        this.waterY = lerp(this.level.tideLowY, this.level.tidePeakY, smoothstep(0, 1, u));
        this.tidePhase = 'rising';
        if (!this.warnedThisCycle) {
          this.warnedThisCycle = true;
          if (this.callbacks.onSurgeWarning) this.callbacks.onSurgeWarning();
        }
      } else {
        this.waterY = this.level.tidePeakY;
        this.tidePhase = 'crest';
      }

      this.tideRemaining = Math.max(0, period - cycleT);

      // Update quadrupole submergence
      for (const q of this.quadrupoles) {
        const wasSub = q.submerged;
        q.submerged = q.leverY >= this.waterY;
        if (!wasSub && q.submerged) {
          this.spawnPopup(q.leverX, q.leverY - 24, 'LEVER SUBMERGED!', '#ff5b6e');
        }
        q.pulseAnim = Math.max(0, q.pulseAnim - dt * 2.8);
        q.holdTime += dt;
      }
    }

    updateRunoffs() {
      for (const r of this.runoffs) {
        const t = (this.elapsed + (r.phaseOffset || 0)) % r.period;
        const warnDur = 1.45;
        const activeStart = r.period - r.activeDuration;
        const warnStart = Math.max(0, activeStart - warnDur);

        if (r.divertible && this.spillwayDiverted) {
          r.curX = r.altX;
          r.curY = r.altY;
        } else {
          r.curX = r.x;
          r.curY = r.y;
        }

        if (t >= activeStart) {
          r.state = 'active';
          r.progress = (t - activeStart) / r.activeDuration;
        } else if (t >= warnStart) {
          r.state = 'warning';
          r.progress = (t - warnStart) / Math.max(0.1, activeStart - warnStart);
        } else {
          r.state = 'idle';
          r.progress = 0;
        }
      }
    }

    step(dt) {
      if (this.status !== 'playing') {
        this.updateEffects(dt);
        return;
      }

      this.elapsed += dt;
      this.updateTide(dt);
      this.updateRunoffs();

      // Spawn ions cleanly until level target reached (or enough in flight)
      this.spawnTimer -= dt;
      const inFlight = this.ions.length;
      if (
        this.spawnTimer <= 0 &&
        this.focusedCount + inFlight < this.level.targetIons + 2 &&
        inFlight < 6
      ) {
        this.spawnIon();
        this.spawnTimer = this.level.spawnInterval;
      }

      const speed = this.level.ionSpeed;
      const turb = this.level.turbulence;
      const defRate = this.level.defocusRate;
      const curvPush = this.level.curvaturePush;

      for (let i = this.ions.length - 1; i >= 0; i--) {
        const ion = this.ions[i];
        const laneGeom = this.lanes[ion.laneIndex];

        ion.dist += speed * dt;
        if (ion.dist >= laneGeom.totalLength) {
          // Ion reached target collector!
          this.handleIonCaptured(ion, laneGeom);
          this.ions.splice(i, 1);
          continue;
        }

        const sample = sampleLaneAtDist(laneGeom, ion.dist);
        ion.sNorm = sample.sNorm;

        // Ambient monsoon drift & centrifugal curve push
        const driftWave =
          Math.sin(this.elapsed * 2.6 + ion.phaseSeed + ion.dist * 0.015) * turb;
        const curveAccel = sample.curvature * speed * speed * 0.016 * curvPush;
        ion.vn += (driftWave + curveAccel) * dt;

        // Mild natural depth wander
        const zSign = ion.z >= 0 ? 1 : -1;
        ion.vz += (0.09 * zSign * defRate + Math.cos(this.elapsed * 2.1 + ion.phaseSeed) * 0.12) * dt;

        // Quadrupole 4-pole alternating field forces
        let insideAnyQuad = false;
        for (const q of this.quadrupoles) {
          if (q.laneIndex !== 'all' && q.laneIndex !== ion.laneIndex) continue;
          const distToQ = Math.hypot(ion.x - q.x, ion.y - q.y);
          if (distToQ <= q.radius) {
            insideAnyQuad = true;
            const normD = distToQ / q.radius;
            const w = Math.max(0.28, 1 - normD * normD * 0.68);
            const effStrength = q.strength * (q.submerged ? 0.72 : 1.0);
            const effDefocus = defRate * (q.submerged ? 0.55 : 1.0);

            if (q.polarity > 0) {
              // X-Pinch (Cyan): focus lateral n, gently defocus depth z
              ion.vn += (-10.8 * ion.n - 4.4 * ion.vn) * w * effStrength * dt;
              const zs = ion.z >= 0 ? 1 : -1;
              ion.vz += (0.85 * ion.z + 0.09 * zs) * w * effDefocus * dt;
            } else {
              // Z-Pinch (Amber): focus depth z, gently defocus lateral n
              ion.vz += (-9.6 * ion.z - 4.1 * ion.vz) * w * effStrength * dt;
              const ns = ion.n >= 0 ? 1 : -1;
              ion.vn += (1.1 * ion.n + 4.5 * ns) * w * effDefocus * dt;
            }
          }
        }

        // Gentle baseline damping outside coils
        const dampN = insideAnyQuad ? 0.992 : 0.985;
        const dampZ = insideAnyQuad ? 0.99 : 0.986;
        ion.vn *= Math.pow(dampN, dt * 60);
        ion.vz *= Math.pow(dampZ, dt * 60);

        ion.n += ion.vn * dt;
        ion.z += ion.vz * dt;

        // Update world coords
        ion.x = sample.x + sample.nx * ion.n;
        ion.y = sample.y + sample.ny * ion.n;

        ion.trail.push({ x: ion.x, y: ion.y });
        if (ion.trail.length > 14) ion.trail.shift();

        // Sweet spot resonance tracking
        const inSweetSpot =
          Math.abs(ion.n) < sample.halfWidth * 0.44 && Math.abs(ion.z) < 0.48;
        if (inSweetSpot) {
          ion.resonanceTime += dt;
        }

        // Collision 1: Tube Wall Collision
        if (Math.abs(ion.n) >= sample.halfWidth - 4) {
          this.handleIonLost(ion, 'TUBE WALL IMPACT', '#ff5b6e');
          this.ions.splice(i, 1);
          continue;
        }

        // Collision 2: Vertical Depth Overflow (Z-scatter)
        if (Math.abs(ion.z) >= 1.0) {
          this.handleIonLost(ion, 'Z-AXIS OVERFLOW', '#ffb74d');
          this.ions.splice(i, 1);
          continue;
        }

        // Collision 3: Monsoon Runoff Wave
        let hitRunoff = false;
        for (const r of this.runoffs) {
          if (r.state === 'active') {
            const dRun = Math.hypot(ion.x - r.curX, ion.y - r.curY);
            if (dRun <= r.radius * 0.78) {
              hitRunoff = true;
              break;
            }
          }
        }
        if (hitRunoff) {
          this.handleIonLost(ion, 'RUNOFF WASHED!', '#ff7043');
          this.ions.splice(i, 1);
          continue;
        }
      }

      this.updateEffects(dt);
      this.checkWinLose();
    }

    handleIonCaptured(ion, laneGeom) {
      this.focusedCount++;
      this.laneCaptured[ion.laneIndex]++;
      const bonus = ion.resonanceTime > 1.2 ? 50 : 0;
      if (bonus > 0) this.resonanceHits++;
      const gained = (100 + bonus) * this.combo;
      this.score += gained;
      this.combo = Math.min(8, this.combo + 1);
      this.maxCombo = Math.max(this.maxCombo, this.combo);

      const end = laneGeom.endPoint;
      this.spawnBurst(end.x, end.y, '#38e59d', 18);
      this.spawnPopup(
        end.x - 45,
        end.y - 24,
        bonus > 0 ? `+${gained} RESONANCE!` : `+${gained}`,
        '#38e59d'
      );

      if (this.callbacks.onCapture) this.callbacks.onCapture(this.combo);
    }

    handleIonLost(ion, reasonText, color) {
      this.lostCount++;
      this.combo = 1;
      this.spawnBurst(ion.x, ion.y, color, 16);
      this.spawnPopup(ion.x, ion.y - 18, reasonText, color);
      if (this.callbacks.onLoss) this.callbacks.onLoss();
    }

    checkWinLose() {
      if (this.lostCount >= this.level.maxLosses) {
        this.status = 'lost';
        this.endReason = 'Monsoon runoff and channel impacts overloaded the sluice!';
        if (this.callbacks.onLose) this.callbacks.onLose(this.endReason);
        return;
      }

      if (this.focusedCount >= this.level.targetIons) {
        this.status = 'won';
        if (this.callbacks.onWin) this.callbacks.onWin();
      }
    }

    updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy * dt;
        pop.life -= dt;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
    }

    getRank() {
      if (this.lostCount === 0 && this.maxCombo >= 4) return 'S';
      if (this.lostCount <= 1) return 'A';
      if (this.lostCount <= 2) return 'B';
      return 'C';
    }
  }

  global.MonsoonPhysics = {
    PhysicsSimulation,
    sampleLaneAtDist
  };
})(window);
