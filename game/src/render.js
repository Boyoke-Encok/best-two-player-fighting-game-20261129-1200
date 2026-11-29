// Ember Clash — everything drawn: the sunset stage, the two fighters, the HUD,
// hit sparks, damage numbers and the big round announcements. Canvas 2D only,
// every shape drawn in code: no images, no fonts loaded, nothing over the network.

import { ARENA, VIEW } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './combat.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** The stage behind the fighters: dusk sky, sun, ridge lines, torches, floor. */
export function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#57204a');
  sky.addColorStop(0.72, '#c65a3c');
  sky.addColorStop(1, '#2a1420');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun with a warm halo.
  const sunX = 640; const sunY = 430;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
  halo.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  halo.addColorStop(0.4, 'rgba(255, 150, 80, 0.35)');
  halo.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fill();

  // Ridge silhouettes, two depths.
  ctx.fillStyle = '#3a1f3d';
  ridge(ctx, 0, 470, 90, 34);
  ctx.fillStyle = '#241428';
  ridge(ctx, 0, 510, 70, 26);

  // Floor: stone slabs with a warm centre glow.
  const floor = ctx.createLinearGradient(0, ARENA.ground, 0, VIEW.height);
  floor.addColorStop(0, '#4a2c33');
  floor.addColorStop(1, '#1c1016');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA.ground, VIEW.width, VIEW.height - ARENA.ground);
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const y = ARENA.ground + 14 + i * 14;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 190, 120, 0.10)';
  for (let i = -6; i <= 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(640 + i * 90, ARENA.ground);
    ctx.lineTo(640 + i * 190, VIEW.height);
    ctx.stroke();
  }

  // Braziers at the arena edges, flames flickering.
  drawTorch(ctx, 96, ARENA.ground, time);
  drawTorch(ctx, VIEW.width - 96, ARENA.ground, time);
}

function ridge(ctx, x0, baseY, step, amp) {
  ctx.beginPath();
  ctx.moveTo(x0, baseY);
  for (let x = 0; x <= VIEW.width; x += step) {
    ctx.lineTo(x, baseY - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + step)));
  }
  ctx.lineTo(VIEW.width, baseY + 40);
  ctx.lineTo(x0, baseY + 40);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(ctx, x, groundY, time) {
  ctx.fillStyle = '#241a12';
  ctx.fillRect(x - 5, groundY - 62, 10, 62);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(x - 12, groundY - 68, 24, 10);
  const flick = Math.sin(time * 0.35 + x) * 3 + Math.sin(time * 0.9) * 2;
  const flame = ctx.createRadialGradient(x, groundY - 82, 2, x, groundY - 82, 26);
  flame.addColorStop(0, 'rgba(255, 230, 140, 0.95)');
  flame.addColorStop(0.5, 'rgba(255, 130, 40, 0.7)');
  flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, groundY - 82 + flick * 0.3, 14, 22 + flick, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** One fighter, drawn from primitives: shadow, legs, torso, arms, head, hair. */
export function drawFighter(ctx, f, time) {
  const def = f.def;
  const dir = f.facing;
  const flash = f.flash > 0;
  ctx.save();
  ctx.translate(f.x, f.y);

  // Ground shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 46, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === 'ko') {
    // Laid out flat, stars circling.
    ctx.rotate(dir * 0.06);
    drawLying(ctx, def, flash);
    ctx.restore();
    return;
  }

  const bob = f.state === 'idle' ? Math.sin(time * 0.08 + f.index * 2) * 2 : 0;
  const lean = f.state === 'hit' ? -dir * 0.22 : f.state === 'block' ? -dir * 0.08 : dir * 0.05;
  ctx.rotate(lean);
  ctx.translate(0, bob);
  const body = flash ? '#ffffff' : def.body;
  const dark = flash ? '#dddddd' : def.dark;
  const skin = flash ? '#ffffff' : def.skin;

  const legSwing = f.state === 'walk' ? Math.sin(f.walkCycle * 0.35) * 14 : 0;
  const crouch = f.state === 'block' ? 12 : 0;
  const hipY = -96 + crouch;
  const footY = 0;

  // Legs.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-14 + legSwing, footY);
  ctx.moveTo(0, hipY);
  ctx.lineTo(14 - legSwing, footY);
  ctx.stroke();

  // Kicking leg, extended toward the foe.
  if (f.state === 'kick' && f.attack) {
    const ext = kickExtension(f);
    ctx.strokeStyle = body;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(dir * ext, -52);
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(dir * ext, -52, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso: a broad gi top with the fighter's trim belt.
  ctx.fillStyle = body;
  roundRect(ctx, -26, -168 + crouch, 52, 76, 12);
  ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-26, -104 + crouch, 52, 9);
  // Chest emblem.
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.arc(dir * 6, -138 + crouch, 8, 0, Math.PI * 2);
  ctx.fill();

  // Arms: guard up, punch extended, or crossed for a block.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 11;
  if (f.state === 'block') {
    ctx.beginPath();
    ctx.moveTo(-6, -150 + crouch);
    ctx.lineTo(dir * 30, -128 + crouch);
    ctx.moveTo(6, -150 + crouch);
    ctx.lineTo(dir * 30, -146 + crouch);
    ctx.stroke();
  } else if (f.state === 'punch' && f.attack) {
    const ext = punchExtension(f);
    ctx.beginPath();
    ctx.moveTo(dir * 10, -152 + crouch);
    ctx.lineTo(dir * ext, -142 + crouch);
    ctx.stroke();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(dir * ext, -142 + crouch, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-dir * 8, -152 + crouch);
    ctx.lineTo(-dir * 2, -128 + crouch);
    ctx.stroke();
  } else if (f.state === 'special' && f.attack) {
    const ext = punchExtension(f) + 14;
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(dir * 10, -152 + crouch);
    ctx.lineTo(dir * ext, -142 + crouch);
    ctx.moveTo(-dir * 10, -152 + crouch);
    ctx.lineTo(dir * ext - 10, -128 + crouch);
    ctx.stroke();
  } else {
    // Guard: fists up by the chin, one forward.
    ctx.beginPath();
    ctx.moveTo(dir * 8, -150 + crouch);
    ctx.lineTo(dir * 26, -132 + crouch);
    ctx.moveTo(-dir * 8, -150 + crouch);
    ctx.lineTo(-dir * 4, -128 + crouch);
    ctx.stroke();
  }

  // Head + hair: Kira's spiky topknot, Bram's mohawk.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(dir * 4, -186 + crouch, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.hair;
  if (f.index === 0) {
    ctx.beginPath();
    ctx.moveTo(dir * 4 - 19, -192 + crouch);
    ctx.lineTo(dir * 4 - 26, -216 + crouch);
    ctx.lineTo(dir * 4 - 8, -202 + crouch);
    ctx.lineTo(dir * 4, -222 + crouch);
    ctx.lineTo(dir * 4 + 12, -204 + crouch);
    ctx.lineTo(dir * 4 + 22, -214 + crouch);
    ctx.lineTo(dir * 4 + 20, -190 + crouch);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent; // headband
    ctx.fillRect(dir * 4 - 19, -196 + crouch, 38, 5);
  } else {
    ctx.beginPath();
    ctx.ellipse(dir * 4, -206 + crouch, 7, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(dir * 4 - 4, -196 + crouch, 8, 8);
  }
  // Eye, always facing the foe.
  ctx.fillStyle = '#14100c';
  ctx.beginPath();
  ctx.arc(dir * 12, -188 + crouch, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Special-ready aura: a glow ring under a full meter.
  if (f.meter >= 100 && f.state !== 'ko') {
    ctx.strokeStyle = `rgba(255, 215, 90, ${0.5 + 0.3 * Math.sin(time * 0.2)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -100, 66, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLying(ctx, def, flash) {
  ctx.fillStyle = flash ? '#ffffff' : def.body;
  roundRect(ctx, -70, -26, 140, 30, 10);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : def.skin;
  ctx.beginPath();
  ctx.arc(78, -14, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.hair;
  ctx.beginPath();
  ctx.arc(78, -20, 15, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-60, -26);
  ctx.lineTo(-78, 0);
  ctx.moveTo(60, -26);
  ctx.lineTo(76, 0);
  ctx.stroke();
}

function punchExtension(f) {
  const { def } = f.attack;
  const t = f.stateTime;
  if (t < def.startup) return 26 + (t / def.startup) * 30;
  if (t < def.startup + def.active) return 78;
  const back = (t - def.startup - def.active) / def.recovery;
  return 78 - back * 52;
}

function kickExtension(f) {
  const { def } = f.attack;
  const t = f.stateTime;
  if (t < def.startup) return 20 + (t / def.startup) * 50;
  if (t < def.startup + def.active) return 96;
  const back = (t - def.startup - def.active) / def.recovery;
  return 96 - back * 76;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

/** Health bars, names, round pips, timer, meters. */
export function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  drawHealthBar(ctx, 40, 26, 520, 30, a, false);
  drawHealthBar(ctx, VIEW.width - 560, 26, 520, 30, b, true);
  // Round pips under each bar, below the fighter names.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = a.roundsWon > i ? '#ffd75e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 26, 96, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.roundsWon > i ? '#ffd75e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW.width - 56 - i * 26, 96, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer in the middle.
  ctx.fillStyle = '#1c1016';
  ctx.beginPath();
  ctx.arc(640, 46, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd75e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = match.timerSeconds <= 10 ? '#ff5a4e' : '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(match.timerSeconds), 640, 48);

  // Special meters along the bottom.
  drawMeter(ctx, 40, VIEW.height - 34, 300, 14, a);
  drawMeter(ctx, VIEW.width - 340, VIEW.height - 34, 300, 14, b);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd75e';
  ctx.textAlign = 'left';
  ctx.fillText(a.meter >= 100 ? 'SPECIAL READY — press H' : 'SPECIAL', 40, VIEW.height - 44);
  ctx.textAlign = 'right';
  ctx.fillText(b.meter >= 100 ? 'SPECIAL READY — press /' : 'SPECIAL', VIEW.width - 40, VIEW.height - 44);
}

function drawHealthBar(ctx, x, y, w, h, f, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  const ratio = clamp01(f.hp / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ff5a4e');
  grad.addColorStop(0.55, '#ffb347');
  grad.addColorStop(1, '#7be07b');
  ctx.fillStyle = '#3a1210';
  ctx.fillRect(x, y, w, h);
  const fillW = w * ratio;
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fillW, y, fillW, h);
  else ctx.fillRect(x, y, fillW, h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x, y, w, 5);
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${f.def.name}  ·  ${f.def.title}`, flip ? x + w : x, y + h + 26);
  ctx.shadowBlur = 0;
}

function drawMeter(ctx, x, y, w, h, f) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#241428';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = f.meter >= 100 ? '#ffd75e' : f.def.accent;
  ctx.fillRect(x, y, w * clamp01(f.meter / 100), h);
}

/** Sparks, damage numbers and the centre announcement. */
export function drawFx(ctx, match) {
  for (const p of match.particles) {
    ctx.globalAlpha = clamp01(p.life / p.maxLife);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.size;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const fl of match.floaters) {
    ctx.globalAlpha = clamp01(fl.life / 45);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = fl.color;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 6;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  if (match.announce && match.announceTime < 90) {
    const t = match.announceTime;
    const scale = t < 8 ? 1 + (8 - t) * 0.12 : 1;
    const alpha = t > 70 ? clamp01((90 - t) / 20) : 1;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 8, 10, 0.9)';
    ctx.strokeText(match.announce, 0, 0);
    ctx.fillStyle = match.announce === 'K.O.!' ? '#ff4b3e' : '#ffd75e';
    ctx.fillText(match.announce, 0, 0);
    ctx.restore();
  }
}

/** Title screen: logo, menu buttons, controls. Buttons are returned for clicks. */
export function drawTitle(ctx, time) {
  ctx.fillStyle = 'rgba(12, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 110px sans-serif';
  ctx.fillText('EMBER CLASH', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('A two-player fighting game — best of three rounds', 640, 215);
  ctx.shadowBlur = 0;

  const buttons = [
    { id: 'versus', label: '1  FIGHT 2P  —  two players, one keyboard', x: 390, y: 300, w: 500, h: 56 },
    { id: 'cpu', label: '2  FIGHT THE CPU  —  you are Kira', x: 390, y: 370, w: 500, h: 56 },
    { id: 'demo', label: '3  CPU vs CPU DEMO  —  sit back and watch', x: 390, y: 440, w: 500, h: 56 },
  ];
  for (const b of buttons) {
    const hover = b.hover === true;
    ctx.fillStyle = hover ? '#ff6b35' : 'rgba(255, 107, 53, 0.85)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(b.label, 640, b.y + b.h / 2);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '16px sans-serif';
  ctx.fillText('P1 — A / D move · W jump · S block · F punch · G kick · H special', 640, 540);
  ctx.fillText('P2 — ← / → move · ↑ jump · ↓ block · , punch · . kick · / special', 640, 566);
  ctx.fillText('First to win 2 rounds takes the match · 60 second rounds · M mutes sound', 640, 592);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Click a button or press 1, 2 or 3', 640, 640);
  return buttons;
}

/** Match-end screen: winner, rematch and menu buttons. */
export function drawMatchEnd(ctx, match) {
  ctx.fillStyle = 'rgba(12, 6, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = match.fighters[match.matchWinner];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText(`${winner.def.name} WINS THE MATCH!`, 640, 240);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${match.fighters[0].roundsWon}  —  ${match.fighters[1].roundsWon}   ·   ${winner.def.title} takes the ember crown`, 640, 310);
  ctx.shadowBlur = 0;
  const buttons = [
    { id: 'rematch', label: 'REMATCH  (R)', x: 440, y: 380, w: 400, h: 56 },
    { id: 'menu', label: 'BACK TO TITLE  (Esc)', x: 440, y: 452, w: 400, h: 56 },
  ];
  for (const b of buttons) {
    ctx.fillStyle = b.hover === true ? '#ff6b35' : 'rgba(255, 107, 53, 0.85)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(b.label, 640, b.y + b.h / 2);
  }
  return buttons;
}
