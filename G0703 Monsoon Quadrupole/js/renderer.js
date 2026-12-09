(function (global) {
  'use strict';

  const W = 1280;
  const H = 720;

  class MonsoonRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      if (this.ctx && typeof this.ctx.roundRect !== 'function') {
        this.ctx.roundRect = function (x, y, w, h, r) {
          const rad = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
          this.moveTo(x + rad, y);
          this.lineTo(x + w - rad, y);
          this.quadraticCurveTo(x + w, y, x + w, y + rad);
          this.lineTo(x + w, y + h - rad);
          this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
          this.lineTo(x + rad, y + h);
          this.quadraticCurveTo(x, y + h, x, y + h - rad);
          this.lineTo(x, y + rad);
          this.quadraticCurveTo(x, y, x + rad, y);
          this.closePath();
          return this;
        };
      }
      this.rainDrops = [];
      for (let i = 0; i < 95; i++) {
        this.rainDrops.push({
          x: Math.random() * W,
          y: Math.random() * H,
          len: 12 + Math.random() * 18,
          spd: 420 + Math.random() * 240
        });
      }
      this.hitTargets = []; // Interactive clickable boxes updated each frame
    }

    draw(sim, dt) {
      const ctx = this.ctx;
      this.hitTargets = [];

      ctx.save();
      ctx.clearRect(0, 0, W, H);

      this.drawBackgroundTerraces(ctx, sim.elapsed);
      this.drawTubes(ctx, sim);
      this.drawRunoffs(ctx, sim);
      this.drawQuadrupoleFields(ctx, sim);
      this.drawCollectors(ctx, sim);
      this.drawSplitterOrSpillway(ctx, sim);
      this.drawIons(ctx, sim);
      this.drawParticles(ctx, sim);
      this.drawWaterTide(ctx, sim);
      this.drawLevers(ctx, sim); // Drawn over water crest with underwater tint if submerged
      this.drawRain(ctx, dt);
      this.drawPopups(ctx, sim);
      this.drawGuidedOverlay(ctx, sim);

      ctx.restore();
    }

    drawBackgroundTerraces(ctx, t) {
      // Deep mountain monsoon sky-slate gradient
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0a1c24');
      bg.addColorStop(0.5, '#0e282d');
      bg.addColorStop(1, '#08171c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Stylized stepped hillside paddy terraces
      const terraces = [
        { yBase: 115, amp: 14, freq: 0.0045, fill: 'rgba(20, 62, 58, 0.45)', rim: 'rgba(84, 175, 145, 0.22)' },
        { yBase: 225, amp: 18, freq: 0.0038, fill: 'rgba(17, 54, 52, 0.5)', rim: 'rgba(72, 160, 138, 0.2)' },
        { yBase: 345, amp: 16, freq: 0.0042, fill: 'rgba(14, 46, 48, 0.55)', rim: 'rgba(65, 150, 135, 0.2)' },
        { yBase: 465, amp: 20, freq: 0.0035, fill: 'rgba(12, 39, 44, 0.62)', rim: 'rgba(58, 140, 132, 0.22)' },
        { yBase: 585, amp: 15, freq: 0.0048, fill: 'rgba(9, 30, 36, 0.72)', rim: 'rgba(48, 125, 125, 0.22)' }
      ];

      terraces.forEach((tr, idx) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 32) {
          const y = tr.yBase + Math.sin(x * tr.freq + idx * 1.4) * tr.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = tr.fill;
        ctx.fill();

        // Stone terrace lip
        ctx.beginPath();
        for (let x = 0; x <= W; x += 32) {
          const y = tr.yBase + Math.sin(x * tr.freq + idx * 1.4) * tr.amp;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = tr.rim;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Swaying paddy tufts along terrace edge
        ctx.strokeStyle = 'rgba(72, 195, 135, 0.24)';
        ctx.lineWidth = 1.4;
        for (let x = 60 + idx * 35; x < W - 40; x += 110) {
          const y = tr.yBase + Math.sin(x * tr.freq + idx * 1.4) * tr.amp;
          const sway = Math.sin(t * 2.4 + x * 0.02) * 3.5;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - 3 + sway, y - 10);
          ctx.moveTo(x + 3, y);
          ctx.lineTo(x + 4 + sway, y - 11);
          ctx.stroke();
        }
      });
    }

    drawTubes(ctx, sim) {
      for (const lane of sim.lanes) {
        const samples = lane.samples;

        // Build left & right wall polygon
        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const wx = s.x + s.nx * s.halfWidth;
          const wy = s.y + s.ny * s.halfWidth;
          if (i === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        for (let i = samples.length - 1; i >= 0; i--) {
          const s = samples[i];
          const wx = s.x - s.nx * s.halfWidth;
          const wy = s.y - s.ny * s.halfWidth;
          ctx.lineTo(wx, wy);
        }
        ctx.closePath();

        // Translucent sluice glass fill
        ctx.fillStyle = 'rgba(8, 28, 38, 0.72)';
        ctx.fill();

        // Stone/copper outer casing border
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(105, 195, 215, 0.55)';
        ctx.stroke();

        // Inner centerline guide
        ctx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          if (i === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        }
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -sim.elapsed * 42;
        ctx.strokeStyle = 'rgba(45, 226, 230, 0.25)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);

        // Flow directional chevrons
        for (let i = 18; i < samples.length - 12; i += 28) {
          const s = samples[i];
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(Math.atan2(s.ty, s.tx));
          ctx.beginPath();
          ctx.moveTo(-5, -6);
          ctx.lineTo(4, 0);
          ctx.lineTo(-5, 6);
          ctx.strokeStyle = 'rgba(130, 235, 245, 0.24)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw ion inlet emitter nozzle at lane[0].startPoint
      const start = sim.lanes[0].startPoint;
      ctx.save();
      ctx.translate(start.x, start.y);
      ctx.fillStyle = '#183f4d';
      ctx.strokeStyle = '#2de2e6';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2de2e6';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INLET', 0, -24);
      ctx.restore();
    }

    drawQuadrupoleFields(ctx, sim) {
      for (const q of sim.quadrupoles) {
        const isX = q.polarity > 0;
        const mainColor = isX ? '#2de2e6' : '#ffb74d';
        const secColor = isX ? 'rgba(45, 226, 230, 0.14)' : 'rgba(255, 183, 77, 0.14)';

        // Mechanical linkage cable between quadrupole ring and its terrace lever
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.leverX, q.leverY);
        ctx.strokeStyle = q.submerged ? 'rgba(255, 91, 110, 0.45)' : 'rgba(165, 215, 225, 0.35)';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Influence aura
        const grad = ctx.createRadialGradient(q.x, q.y, 12, q.x, q.y, q.radius);
        grad.addColorStop(0, secColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.radius, 0, Math.PI * 2);
        ctx.fill();

        // Outer influence dashed ring
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.radius * 0.45, 0, Math.PI * 2);
        ctx.strokeStyle = isX ? 'rgba(45, 226, 230, 0.35)' : 'rgba(255, 183, 77, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pulse ring on toggle
        if (q.pulseAnim > 0) {
          ctx.beginPath();
          ctx.arc(q.x, q.y, 30 + (1 - q.pulseAnim) * 48, 0, Math.PI * 2);
          ctx.strokeStyle = mainColor;
          ctx.globalAlpha = q.pulseAnim * 0.7;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Four-pole electrodes around (q.x, q.y)
        const poleDist = 42;
        const poles = [
          { dx: 0, dy: -poleDist, pair: 'X', sign: '+' },
          { dx: 0, dy: poleDist, pair: 'X', sign: '+' },
          { dx: -poleDist, dy: 0, pair: 'Z', sign: '-' },
          { dx: poleDist, dy: 0, pair: 'Z', sign: '-' }
        ];

        for (const p of poles) {
          const active = (isX && p.pair === 'X') || (!isX && p.pair === 'Z');
          const px = q.x + p.dx;
          const py = q.y + p.dy;

          ctx.save();
          ctx.translate(px, py);
          ctx.beginPath();
          ctx.arc(0, 0, active ? 10.5 : 8, 0, Math.PI * 2);
          ctx.fillStyle = active ? mainColor : '#1b3540';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = active ? '#ffffff' : 'rgba(130, 185, 200, 0.45)';
          ctx.stroke();

          if (active && !q.submerged) {
            ctx.shadowColor = mainColor;
            ctx.shadowBlur = 12;
            ctx.stroke();
            ctx.shadowBlur = 0;
          }
          ctx.restore();
        }

        // Hyperbolic 4-pole field lines
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.strokeStyle = isX ? 'rgba(45, 226, 230, 0.35)' : 'rgba(255, 183, 77, 0.35)';
        ctx.lineWidth = 1.4;
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(sx * 8, sy * 28);
            ctx.quadraticCurveTo(sx * 10, sy * 10, sx * 28, sy * 8);
            ctx.stroke();
          }
        }

        // Center polarity symbol
        ctx.fillStyle = q.submerged ? '#ff5b6e' : mainColor;
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isX ? '⟷' : '◎', 0, 0);
        ctx.restore();
      }
    }

    drawRunoffs(ctx, sim) {
      for (const r of sim.runoffs) {
        if (r.state === 'idle') continue;

        ctx.save();
        ctx.translate(r.curX, r.curY);

        if (r.state === 'warning') {
          const pulse = 0.5 + 0.5 * Math.sin(sim.elapsed * 14);
          ctx.beginPath();
          ctx.arc(0, 0, r.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 145, 0, ${0.1 + pulse * 0.12})`;
          ctx.fill();
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = `rgba(255, 183, 77, ${0.55 + pulse * 0.4})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#ffd166';
          ctx.font = 'bold 10px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠ RUNOFF SOON', 0, -r.radius - 8);
        } else if (r.state === 'active') {
          // Swirling muddy monsoon runoff surge
          const rot = sim.elapsed * 4.5;
          const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, r.radius);
          grad.addColorStop(0, 'rgba(196, 118, 48, 0.92)');
          grad.addColorStop(0.65, 'rgba(130, 80, 35, 0.8)');
          grad.addColorStop(1, 'rgba(90, 65, 32, 0.08)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r.radius, 0, Math.PI * 2);
          ctx.fill();

          // Foam swirl arcs
          ctx.rotate(rot);
          ctx.strokeStyle = 'rgba(255, 224, 178, 0.72)';
          ctx.lineWidth = 2.4;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.arc(0, 0, r.radius * (0.42 + a * 0.16), a * 2.1, a * 2.1 + 1.4);
            ctx.stroke();
          }
          ctx.rotate(-rot);

          ctx.fillStyle = '#ffab91';
          ctx.font = 'bold 10px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(r.label || 'RUNOFF', 0, -r.radius - 8);
        }
        ctx.restore();
      }
    }

    drawSplitterOrSpillway(ctx, sim) {
      if (sim.level.hasSplitter) {
        const x = sim.level.splitterX;
        const y = sim.level.splitterY;
        const targetLane = sim.lanes[sim.splitterTarget];

        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#11303b';
        ctx.fill();
        ctx.strokeStyle = '#2de2e6';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Pointer toward next lane
        const ang =
          sim.lanes.length === 2
            ? sim.splitterTarget === 0
              ? -0.55
              : 0.55
            : (sim.splitterTarget - 1) * 0.65;
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-6, -5);
        ctx.lineTo(13, 0);
        ctx.lineTo(-6, 5);
        ctx.closePath();
        ctx.fillStyle = '#ffd166';
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`[F] NEXT: ${targetLane.label}`, x, y - 30);

        this.hitTargets.push({ type: 'gate', x, y, r: 30 });
      } else if (sim.level.hasSpillway) {
        const x = sim.level.spillwayX;
        const y = sim.level.spillwayY;
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.roundRect(-34, -18, 68, 36, 9);
        ctx.fillStyle = sim.spillwayDiverted ? '#402612' : '#12313c';
        ctx.fill();
        ctx.strokeStyle = sim.spillwayDiverted ? '#ffb74d' : '#2de2e6';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[F] SPILLWAY', 0, -2);
        ctx.fillStyle = sim.spillwayDiverted ? '#ffb74d' : '#2de2e6';
        ctx.fillText(sim.spillwayDiverted ? 'DIVERTED' : 'NORMAL', 0, 11);
        ctx.restore();

        this.hitTargets.push({ type: 'gate', x, y, r: 34 });
      }
    }

    drawCollectors(ctx, sim) {
      sim.lanes.forEach((lane, idx) => {
        const end = lane.endPoint;
        const pulse = 1 + 0.08 * Math.sin(sim.elapsed * 5 + idx);

        ctx.save();
        ctx.translate(end.x, end.y);

        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 * pulse);
        glow.addColorStop(0, 'rgba(56, 229, 157, 0.85)');
        glow.addColorStop(0.6, 'rgba(45, 226, 230, 0.25)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 32 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fillStyle = '#0d2b24';
        ctx.fill();
        ctx.strokeStyle = '#38e59d';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#38e59d';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${sim.laneCaptured[idx]}`, 0, 0);

        ctx.fillStyle = '#bdf7df';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.fillText(lane.label, -18, -28);
        ctx.restore();
      });
    }

    drawIons(ctx, sim) {
      for (const ion of sim.ions) {
        // Motion trail
        if (ion.trail.length > 1) {
          for (let i = 1; i < ion.trail.length; i++) {
            const alpha = (i / ion.trail.length) * 0.45;
            ctx.beginPath();
            ctx.moveTo(ion.trail[i - 1].x, ion.trail[i - 1].y);
            ctx.lineTo(ion.trail[i].x, ion.trail[i].y);
            ctx.strokeStyle = `rgba(45, 226, 230, ${alpha})`;
            ctx.lineWidth = (i / ion.trail.length) * 5;
            ctx.stroke();
          }
        }

        const absZ = Math.min(1, Math.abs(ion.z));
        const haloRadius = 11 + absZ * 17;
        const zDanger = absZ > 0.65;

        // Z-Depth Focus Halo (expands & turns amber/red as Z defocuses!)
        ctx.beginPath();
        ctx.arc(ion.x, ion.y, haloRadius, 0, Math.PI * 2);
        ctx.strokeStyle = zDanger
          ? `rgba(255, 91, 110, ${0.65 + 0.35 * Math.sin(sim.elapsed * 18)})`
          : absZ > 0.42
            ? 'rgba(255, 183, 77, 0.78)'
            : 'rgba(56, 229, 157, 0.72)';
        ctx.lineWidth = zDanger ? 2.6 : 1.8;
        ctx.stroke();

        // Core Ion orb
        const coreGrad = ctx.createRadialGradient(ion.x, ion.y, 1, ion.x, ion.y, 10);
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, zDanger ? '#ff8a65' : '#2de2e6');
        coreGrad.addColorStop(1, 'rgba(45, 226, 230, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(ion.x, ion.y, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ion.x, ion.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    }

    drawParticles(ctx, sim) {
      for (const p of sim.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawWaterTide(ctx, sim) {
      const wy = sim.waterY;
      if (wy >= H - 2) return;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) {
        const wave = Math.sin(x * 0.025 + sim.elapsed * 4.5) * 5 + Math.cos(x * 0.015 - sim.elapsed * 3.1) * 3;
        ctx.lineTo(x, wy + wave);
      }
      ctx.lineTo(W, H);
      ctx.closePath();

      const waterGrad = ctx.createLinearGradient(0, wy, 0, H);
      waterGrad.addColorStop(0, 'rgba(26, 145, 178, 0.48)');
      waterGrad.addColorStop(0.35, 'rgba(15, 92, 122, 0.56)');
      waterGrad.addColorStop(1, 'rgba(7, 45, 65, 0.68)');
      ctx.fillStyle = waterGrad;
      ctx.fill();

      // Foam crest line
      ctx.beginPath();
      for (let x = 0; x <= W; x += 24) {
        const wave = Math.sin(x * 0.025 + sim.elapsed * 4.5) * 5 + Math.cos(x * 0.015 - sim.elapsed * 3.1) * 3;
        if (x === 0) ctx.moveTo(x, wy + wave);
        else ctx.lineTo(x, wy + wave);
      }
      ctx.strokeStyle = 'rgba(180, 244, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Flood level badge on left edge
      ctx.fillStyle = 'rgba(7, 22, 30, 0.88)';
      ctx.beginPath();
      ctx.roundRect(14, Math.max(46, wy - 28), 146, 22, 6);
      ctx.fill();
      ctx.strokeStyle = sim.tidePhase === 'crest' ? '#ff5b6e' : '#2de2e6';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = sim.tidePhase === 'crest' ? '#ff9aa6' : '#aef4ff';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        sim.tidePhase === 'crest' ? '🌊 MONSOON CREST!' : '🌊 TIDE RISING',
        22,
        Math.max(61, wy - 13)
      );
      ctx.restore();
    }

    drawLevers(ctx, sim) {
      sim.quadrupoles.forEach((q, idx) => {
        const isX = q.polarity > 0;
        const accent = q.submerged ? '#ff5b6e' : isX ? '#2de2e6' : '#ffb74d';

        ctx.save();
        ctx.translate(q.leverX, q.leverY);

        // Pedestal base
        ctx.beginPath();
        ctx.roundRect(-28, -22, 56, 44, 10);
        ctx.fillStyle = q.submerged ? 'rgba(35, 16, 26, 0.88)' : 'rgba(10, 28, 36, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = accent;
        ctx.stroke();

        // Lever arm pivot
        const tilt = isX ? -0.45 : 0.45;
        ctx.save();
        ctx.translate(0, 6);
        ctx.rotate(tilt);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -24);
        ctx.strokeStyle = '#d7eef5';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, -24, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.restore();

        // Hotkey pill
        ctx.fillStyle = '#08151b';
        ctx.beginPath();
        ctx.roundRect(-26, -34, 22, 16, 5);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(q.hotkey, -15, -22);

        // Mode / Status text
        ctx.fillStyle = accent;
        ctx.font = 'bold 9.5px Segoe UI, sans-serif';
        ctx.fillText(
          q.submerged ? 'LOCKED' : isX ? 'X-PINCH' : 'Z-PINCH',
          0,
          17
        );

        // Submerged electric spark / lock badge
        if (q.submerged) {
          ctx.fillStyle = '#ff5b6e';
          ctx.font = 'bold 10px Segoe UI, sans-serif';
          ctx.fillText('SUBMERGED', 14, -24);
        } else if (q.holdTime > 2.2) {
          // Gentle cadence reminder when held too long
          ctx.fillStyle = '#ffd166';
          ctx.font = 'bold 9px Segoe UI, sans-serif';
          ctx.fillText('FLIP!', 14, -24);
        }

        ctx.restore();

        this.hitTargets.push({
          type: 'lever',
          index: idx,
          x: q.leverX,
          y: q.leverY,
          r: 34
        });
      });
    }

    drawRain(ctx, dt) {
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 232, 245, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const d of this.rainDrops) {
        d.x -= d.spd * 0.22 * dt;
        d.y += d.spd * dt;
        if (d.y > H) {
          d.y = -20;
          d.x = Math.random() * (W + 160);
        }
        if (d.x < -30) {
          d.x = W + 20;
        }
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawPopups(ctx, sim) {
      for (const pop of sim.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }
    }

    drawGuidedOverlay(ctx, sim) {
      // Helpful Level 1 on-canvas guide callouts
      if (sim.level.id === 1 && sim.elapsed < 16) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 22, 28, 0.82)';
        ctx.strokeStyle = 'rgba(45, 226, 230, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(215, 36, 465, 50, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#eaf6f9';
        ctx.font = 'bold 12px Segoe UI, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('GUIDED PRACTICE: Watch the ion halo ring!', 230, 56);
        ctx.fillStyle = '#9fe7ee';
        ctx.font = '11.5px Segoe UI, sans-serif';
        ctx.fillText(
          'Cyan (X-Pinch) centers left/right • Amber (Z-Pinch) shrinks halo • Alternate with SPACE!',
          230,
          74
        );
        ctx.restore();
      }
    }

    pickTarget(canvasX, canvasY) {
      for (const t of this.hitTargets) {
        if (Math.hypot(canvasX - t.x, canvasY - t.y) <= t.r) {
          return t;
        }
      }
      return null;
    }
  }

  global.MonsoonRenderer = MonsoonRenderer;
})(window);
