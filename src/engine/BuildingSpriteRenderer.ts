import type { BuildingDef } from '../data/buildings.data';
import type { BuildingVisualArchetype } from '../systems/BuildingCapabilities';

export interface IsoPt {
  x: number;
  y: number;
}

function shade(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function makeIsoPt(
  pTop: IsoPt,
  pRight: IsoPt,
  pLeft: IsoPt
): (u: number, v: number, z?: number) => IsoPt {
  return (u: number, v: number, z = 0) => ({
    x: pTop.x + (pRight.x - pTop.x) * u + (pLeft.x - pTop.x) * v,
    y: pTop.y + (pRight.y - pTop.y) * u + (pLeft.y - pTop.y) * v - z,
  });
}

function drawPlinth(
  ctx: CanvasRenderingContext2D,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  h: number,
  topCol: string,
  sideCol: string
): void {
  ctx.fillStyle = sideCol;
  ctx.beginPath();
  ctx.moveTo(pLeft.x, pLeft.y);
  ctx.lineTo(pBottom.x, pBottom.y);
  ctx.lineTo(pBottom.x, pBottom.y - h);
  ctx.lineTo(pLeft.x, pLeft.y - h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade(sideCol, -20);
  ctx.beginPath();
  ctx.moveTo(pBottom.x, pBottom.y);
  ctx.lineTo(pRight.x, pRight.y);
  ctx.lineTo(pRight.x, pRight.y - h);
  ctx.lineTo(pBottom.x, pBottom.y - h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = topCol;
  ctx.beginPath();
  ctx.moveTo(pTop.x, pTop.y - h);
  ctx.lineTo(pRight.x, pRight.y - h);
  ctx.lineTo(pBottom.x, pBottom.y - h);
  ctx.lineTo(pLeft.x, pLeft.y - h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

function drawWalls(
  ctx: CanvasRenderingContext2D,
  bTop: IsoPt,
  bRight: IsoPt,
  bBottom: IsoPt,
  bLeft: IsoPt,
  h: number,
  wallColor: string
): void {
  const gL = ctx.createLinearGradient(0, bLeft.y - h, 0, bBottom.y);
  gL.addColorStop(0, shade(wallColor, 12));
  gL.addColorStop(1, shade(wallColor, -10));
  ctx.fillStyle = gL;
  ctx.beginPath();
  ctx.moveTo(bLeft.x, bLeft.y);
  ctx.lineTo(bBottom.x, bBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y - h);
  ctx.lineTo(bLeft.x, bLeft.y - h);
  ctx.closePath();
  ctx.fill();

  const gR = ctx.createLinearGradient(0, bBottom.y - h, 0, bRight.y);
  gR.addColorStop(0, shade(wallColor, -16));
  gR.addColorStop(1, shade(wallColor, -34));
  ctx.fillStyle = gR;
  ctx.beginPath();
  ctx.moveTo(bBottom.x, bBottom.y);
  ctx.lineTo(bRight.x, bRight.y);
  ctx.lineTo(bRight.x, bRight.y - h);
  ctx.lineTo(bBottom.x, bBottom.y - h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(bBottom.x, bBottom.y);
  ctx.lineTo(bBottom.x, bBottom.y - h);
  ctx.stroke();
  void bTop;
}

function drawFlatRoof(
  ctx: CanvasRenderingContext2D,
  bTop: IsoPt,
  bRight: IsoPt,
  bBottom: IsoPt,
  bLeft: IsoPt,
  h: number,
  roofColor: string,
  trimColor: string
): void {
  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(bTop.x, bTop.y - h);
  ctx.lineTo(bRight.x, bRight.y - h);
  ctx.lineTo(bBottom.x, bBottom.y - h);
  ctx.lineTo(bLeft.x, bLeft.y - h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawGableRoof(
  ctx: CanvasRenderingContext2D,
  bTop: IsoPt,
  bRight: IsoPt,
  bBottom: IsoPt,
  bLeft: IsoPt,
  h: number,
  roofColor: string,
  wallColor: string,
  ridgeColor: string,
  peakLift = 11
): void {
  const cx = (bTop.x + bBottom.x) * 0.5;
  const cy = (bTop.y + bBottom.y) * 0.5 - h;
  const exp = (pt: IsoPt) => ({
    x: cx + (pt.x - cx) * 1.13,
    y: cy + (pt.y - (bTop.y + bBottom.y) * 0.5) * 1.13,
  });
  const rTop = exp(bTop);
  const rRight = exp(bRight);
  const rBottom = exp(bBottom);
  const rLeft = exp(bLeft);
  const ridgeA = { x: (rTop.x + rLeft.x) * 0.5, y: (rTop.y + rLeft.y) * 0.5 - peakLift };
  const ridgeB = { x: (rRight.x + rBottom.x) * 0.5, y: (rRight.y + rBottom.y) * 0.5 - peakLift };

  ctx.fillStyle = shade(roofColor, 10);
  ctx.beginPath();
  ctx.moveTo(rLeft.x, rLeft.y + 2);
  ctx.lineTo(rBottom.x, rBottom.y + 2);
  ctx.lineTo(ridgeB.x, ridgeB.y);
  ctx.lineTo(ridgeA.x, ridgeA.y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade(roofColor, -18);
  ctx.beginPath();
  ctx.moveTo(rTop.x, rTop.y + 2);
  ctx.lineTo(rRight.x, rRight.y + 2);
  ctx.lineTo(ridgeB.x, ridgeB.y);
  ctx.lineTo(ridgeA.x, ridgeA.y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shade(wallColor, -6);
  ctx.beginPath();
  ctx.moveTo(rBottom.x, rBottom.y + 2);
  ctx.lineTo(rRight.x, rRight.y + 2);
  ctx.lineTo(ridgeB.x, ridgeB.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = ridgeColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(ridgeA.x, ridgeA.y);
  ctx.lineTo(ridgeB.x, ridgeB.y);
  ctx.stroke();
}

function drawHipRoof(
  ctx: CanvasRenderingContext2D,
  bTop: IsoPt,
  bRight: IsoPt,
  bBottom: IsoPt,
  bLeft: IsoPt,
  h: number,
  roofColor: string,
  accent: string,
  peak = 12
): void {
  const cx = (bTop.x + bBottom.x) * 0.5;
  const peakY = (bTop.y + bBottom.y) * 0.5 - h - peak;
  const slopes: Array<[IsoPt, IsoPt, string]> = [
    [bTop, bLeft, shade(roofColor, 14)],
    [bLeft, bBottom, shade(roofColor, 4)],
    [bBottom, bRight, shade(roofColor, -22)],
    [bRight, bTop, shade(roofColor, -10)],
  ];
  for (const [a, b, col] of slopes) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - h);
    ctx.lineTo(b.x, b.y - h);
    ctx.lineTo(cx, peakY);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, peakY, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawIsoBoxAt(
  ctx: CanvasRenderingContext2D,
  iso: (u: number, v: number, z?: number) => IsoPt,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  zBase: number,
  h: number,
  wallColor: string,
  roofColor: string,
  trim = 'rgba(255,255,255,0.22)'
): { top: IsoPt; right: IsoPt; bottom: IsoPt; left: IsoPt } {
  const top = iso(u0, v0, zBase);
  const right = iso(u1, v0, zBase);
  const bottom = iso(u1, v1, zBase);
  const left = iso(u0, v1, zBase);
  drawWalls(ctx, top, right, bottom, left, h, wallColor);
  drawFlatRoof(ctx, top, right, bottom, left, h, roofColor, trim);
  return { top, right, bottom, left };
}

function drawWindowsGrid(
  ctx: CanvasRenderingContext2D,
  bLeft: IsoPt,
  bBottom: IsoPt,
  bRight: IsoPt,
  bHeight: number,
  floors: number,
  colsL: number,
  colsR: number,
  winLeftCol: string,
  winRightCol: string,
  balconies = false
): void {
  for (let f = 0; f < floors; f++) {
    const fy = bHeight * ((f + 0.65) / (floors + 0.35));
    for (let c = 0; c < colsL; c++) {
      const t = (c + 1) / (colsL + 1);
      const wx = bLeft.x + (bBottom.x - bLeft.x) * t;
      const wy = bLeft.y + (bBottom.y - bLeft.y) * t - fy;
      ctx.fillStyle = winLeftCol;
      ctx.fillRect(wx - 2.3, wy - 2.8, 4.6, 4.8);
      if (balconies && f >= 1 && (c + f) % 2 === 0) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(wx - 3.6, wy + 2, 7.2, 1.8);
      }
    }
    for (let c = 0; c < colsR; c++) {
      const t = (c + 1) / (colsR + 1);
      const wx = bBottom.x + (bRight.x - bBottom.x) * t;
      const wy = bBottom.y + (bRight.y - bBottom.y) * t - fy;
      ctx.fillStyle = winRightCol;
      ctx.fillRect(wx - 2.3, wy - 2.8, 4.6, 4.8);
      if (balconies && f >= 1 && (c + f) % 2 === 1) {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(wx - 3.6, wy + 2, 7.2, 1.8);
      }
    }
  }
}

function drawStack(ctx: CanvasRenderingContext2D, x: number, baseY: number, h: number, band: string): void {
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(x - 3.6, baseY);
  ctx.lineTo(x + 3.6, baseY);
  ctx.lineTo(x + 2.4, baseY - h);
  ctx.lineTo(x - 2.4, baseY - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = band;
  ctx.fillRect(x - 2.8, baseY - h + 2, 5.6, 2.5);
  ctx.fillStyle = 'rgba(226,232,240,0.48)';
  ctx.beginPath();
  ctx.arc(x + 1.5, baseY - h - 3.5, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 4, baseY - h - 7, 1.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawCylinderTank(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  r: number,
  h: number,
  bodyCol: string,
  bandCol: string,
  domed = true
): void {
  ctx.fillStyle = shade(bodyCol, -6);
  ctx.fillRect(x - r, baseY - h, r * 2, h);
  ctx.fillStyle = shade(bodyCol, -24);
  ctx.fillRect(x, baseY - h, r, h);
  ctx.fillStyle = bandCol;
  ctx.fillRect(x - r, baseY - h * 0.55, r * 2, 1.8);
  ctx.fillStyle = shade(bodyCol, 14);
  ctx.beginPath();
  if (domed) {
    ctx.arc(x, baseY - h, r, Math.PI, 0);
  } else {
    ctx.ellipse(x, baseY - h, r, r * 0.45, 0, 0, Math.PI * 2);
  }
  ctx.fill();
}

function drawTreeCluster(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col = '#16a34a'): void {
  ctx.fillStyle = '#78350f';
  ctx.fillRect(x - 1.4, y - r * 0.6, 2.8, r * 0.8);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y - r, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(col, 18);
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 1.15, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawOreHeap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  baseCol: string,
  highlightCol: string,
  flecksCol?: string
): void {
  ctx.fillStyle = shade(baseCol, -24);
  ctx.beginPath();
  ctx.moveTo(x - rx, y);
  ctx.quadraticCurveTo(x, y - ry * 1.65, x + rx, y);
  ctx.quadraticCurveTo(x, y + ry * 0.55, x - rx, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = baseCol;
  ctx.beginPath();
  ctx.moveTo(x - rx + 1, y - 0.5);
  ctx.quadraticCurveTo(x - rx * 0.15, y - ry * 1.5, x + 2, y - 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = highlightCol;
  ctx.fillRect(x - 3, y - ry * 0.9, 2.5, 2.2);
  ctx.fillRect(x + 1.5, y - ry * 0.6, 2.2, 2);
  if (flecksCol) {
    ctx.fillStyle = flecksCol;
    ctx.fillRect(x - 1, y - ry * 0.75, 2.2, 2.2);
    ctx.fillRect(x + 3.5, y - ry * 0.45, 2, 2);
  }
}

function drawResidential(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): void {
  const iso = makeIsoPt(pTop, pRight, pLeft);

  if (arch === 'res_cabin') {
    // Cozy off-grid timber cabin with front porch & stacked firewood, zero industrial stacks
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 3, '#65a30d', '#4d7c0f');
    const b = drawIsoBoxAt(ctx, iso, 0.18, 0.18, 0.82, 0.82, 3, 14 + (tier - 1) * 4, '#a16207', '#7c2d12');
    drawGableRoof(ctx, b.top, b.right, b.bottom, b.left, 14 + (tier - 1) * 4, def.roofColor, '#a16207', '#fde047', 11);
    drawWindowsGrid(ctx, b.left, b.bottom, b.right, 14 + (tier - 1) * 4, 1, 1, 1, '#fef08a', '#fde047');
    const door = iso(0.5, 0.83, 3);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(door.x - 2.5, door.y - 8, 5, 8);
    // Warm porch awning + firewood bundle + garden bush
    ctx.fillStyle = '#d97706';
    ctx.fillRect(door.x - 5, door.y - 9, 10, 2);
    const bush = iso(0.84, 0.72, 3);
    drawTreeCluster(ctx, bush.x, bush.y, 4, '#22c55e');
    return;
  }

  if (arch === 'res_cottage' || arch === 'res_rowhouse') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#84cc16', '#4d7c0f');
    const isRow = arch === 'res_rowhouse';
    const units = isRow ? Math.max(2, Math.min(4, Math.max(def.width, def.height))) : 2;
    const h = (isRow ? 22 : 16) + (tier - 1) * 5;
    const alongU = def.width >= def.height;

    for (let u = 0; u < units; u++) {
      const a = 0.08 + (u / units) * 0.84;
      const c = 0.08 + ((u + 1) / units) * 0.84;
      const box = alongU
        ? drawIsoBoxAt(ctx, iso, a, 0.16, c - 0.03, 0.82, 4, h, u % 2 === 0 ? def.wallColor : shade(def.wallColor, -8), def.roofColor)
        : drawIsoBoxAt(ctx, iso, 0.16, a, 0.82, c - 0.03, 4, h, u % 2 === 0 ? def.wallColor : shade(def.wallColor, -8), def.roofColor);
      drawGableRoof(
        ctx,
        box.top,
        box.right,
        box.bottom,
        box.left,
        h,
        u % 2 === 0 ? def.roofColor : shade(def.roofColor, 10),
        def.wallColor,
        tier >= 2 ? '#fde047' : shade(def.accentColor, 20),
        10
      );
      drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, isRow ? 2 : 1, 1, 1, '#fef08a', '#fde047');
    }
    // Front hedge row
    const f0 = iso(0.14, 0.9, 4);
    const f1 = iso(0.86, 0.9, 4);
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(f0.x, f0.y);
    ctx.lineTo(f1.x, f1.y);
    ctx.stroke();
    return;
  }

  if (arch === 'res_apartment') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#64748b', '#475569');
    const h = 34 + (tier - 1) * 9;
    const main = drawIsoBoxAt(ctx, iso, 0.1, 0.1, 0.9, 0.9, 4, h, def.wallColor, def.roofColor, '#e2e8f0');
    drawWindowsGrid(
      ctx,
      main.left,
      main.bottom,
      main.right,
      h,
      3 + (tier >= 2 ? 1 : 0),
      Math.max(2, def.height),
      Math.max(2, def.width),
      '#bae6fd',
      '#7dd3fc',
      true
    );
    // Rooftop residential pergola + terrace garden shrubs (no industrial stacks!)
    const gPt = iso(0.38, 0.42, 4 + h);
    drawTreeCluster(ctx, gPt.x, gPt.y, 5, '#22c55e');
    const gPt2 = iso(0.65, 0.62, 4 + h);
    drawTreeCluster(ctx, gPt2.x, gPt2.y, 4, '#4ade80');
    // Ground-floor awning canopy
    const door = iso(0.5, 0.9, 4);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(door.x - 8, door.y - 10, 16, 4);
    return;
  }

  // res_tower & res_arcology (setback luxury residential sky-terraces with trees & balconies)
  drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 5, '#94a3b8', '#475569');
  const isArc = arch === 'res_arcology';
  const h1 = (isArc ? 44 : 38) + (tier - 1) * 8;
  const b1 = drawIsoBoxAt(ctx, iso, 0.1, 0.1, 0.9, 0.9, 5, h1, def.wallColor, def.roofColor, '#f8fafc');
  drawWindowsGrid(
    ctx,
    b1.left,
    b1.bottom,
    b1.right,
    h1,
    4,
    Math.max(2, def.height),
    Math.max(2, def.width),
    '#e0f2fe',
    '#7dd3fc',
    true
  );

  // Setback upper residential tower with sky-garden terrace
  const h2 = (isArc ? 32 : 24) + (tier - 1) * 7;
  const b2 = drawIsoBoxAt(
    ctx,
    iso,
    0.22,
    0.22,
    0.78,
    0.78,
    5 + h1,
    h2,
    shade(def.wallColor, 10),
    shade(def.roofColor, 14),
    '#fde047'
  );
  drawWindowsGrid(ctx, b2.left, b2.bottom, b2.right, h2, 3, 2, 2, '#fef08a', '#bae6fd', true);

  // Sky-garden trees on setback deck
  const sg1 = iso(0.16, 0.78, 5 + h1);
  const sg2 = iso(0.82, 0.22, 5 + h1);
  drawTreeCluster(ctx, sg1.x, sg1.y, 4.5, '#22c55e');
  drawTreeCluster(ctx, sg2.x, sg2.y, 4.5, '#4ade80');

  if (isArc) {
    // Sleek residential eco-spire crown
    const crownPt = iso(0.5, 0.5, 5 + h1 + h2);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(crownPt.x, crownPt.y - 3, 14, 8, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(crownPt.x, crownPt.y - 10, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    void cx;
    void cy;
  }
}

function drawMineOrQuarryVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): void {
  const iso = makeIsoPt(pTop, pRight, pLeft);
  const isQuarry = arch.startsWith('quarry_');

  let plinthTop = '#64748b';
  let pitFill = '#1e293b';
  let heapA = '#475569';
  let heapB = '#94a3b8';
  let flecks: string | undefined;
  let towerCol = '#94a3b8';

  if (arch === 'mine_coal') {
    plinthTop = '#334155';
    pitFill = '#090d16';
    heapA = '#111827';
    heapB = '#374151';
    towerCol = '#94a3b8';
  } else if (arch === 'mine_iron') {
    plinthTop = '#7c2d12';
    pitFill = '#3b150c';
    heapA = '#9a3412';
    heapB = '#ea580c';
    towerCol = '#cbd5e1';
  } else if (arch === 'mine_copper') {
    plinthTop = '#92400e';
    pitFill = '#451a03';
    heapA = '#c2410c';
    heapB = '#fb923c';
    flecks = '#2dd4bf'; // verdigris malachite glints
    towerCol = '#d97706';
  } else if (arch === 'mine_gold') {
    plinthTop = '#78350f';
    pitFill = '#292524';
    heapA = '#a16207';
    heapB = '#eab308';
    flecks = '#fef08a';
    towerCol = '#fbbf24';
  } else if (arch === 'mine_silver') {
    plinthTop = '#475569';
    pitFill = '#1e293b';
    heapA = '#94a3b8';
    heapB = '#e2e8f0';
    flecks = '#ffffff';
    towerCol = '#e2e8f0';
  } else if (arch === 'quarry_marble') {
    plinthTop = '#e2e8f0';
    pitFill = '#cbd5e1';
    heapA = '#f1f5f9';
    heapB = '#ffffff';
    towerCol = '#b45309';
  } else if (arch === 'quarry_clay_sand') {
    const isSand = def.id.includes('sand');
    plinthTop = isSand ? '#fde68a' : '#b45309';
    pitFill = isSand ? '#d97706' : '#7c2d12';
    heapA = isSand ? '#f59e0b' : '#c2410c';
    heapB = isSand ? '#fef08a' : '#ea580c';
    towerCol = '#f59e0b';
  } else {
    plinthTop = '#64748b';
    pitFill = '#334155';
    heapA = '#64748b';
    heapB = '#cbd5e1';
    towerCol = '#d97706';
  }

  drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4 + (tier - 1), plinthTop, '#334155');

  if (isQuarry) {
    // Stepped open-cut quarry terraces + cut stone/marble blocks or dredger pit
    const pitC = iso(0.45, 0.48, 4);
    ctx.fillStyle = pitFill;
    ctx.beginPath();
    ctx.ellipse(pitC.x, pitC.y, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    if (arch === 'quarry_marble' || arch === 'quarry_stone') {
      // Stepped quarry benches + stacked cut blocks
      drawIsoBoxAt(ctx, iso, 0.14, 0.14, 0.56, 0.42, 4, 8 + tier * 2, heapA, heapB);
      drawIsoBoxAt(ctx, iso, 0.58, 0.62, 0.82, 0.84, 4, 6 + tier * 2, heapB, '#ffffff');
    } else {
      // Clay / sand basin + water sheen for sand dredger
      if (def.id.includes('sand')) {
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.ellipse(pitC.x - 2, pitC.y + 1, 10, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawOreHeap(ctx, pitC.x + 12, pitC.y + 4, 9, 6, heapA, heapB);
    }
    // Quarry derrick crane hoisting block/bucket
    const craneBase = iso(0.76, 0.34, 4);
    ctx.strokeStyle = towerCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(craneBase.x, craneBase.y);
    ctx.lineTo(craneBase.x, craneBase.y - 24 - tier * 4);
    ctx.lineTo(pitC.x, craneBase.y - 18 - tier * 3);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pitC.x, craneBase.y - 18 - tier * 3);
    ctx.lineTo(pitC.x, pitC.y - 4);
    ctx.stroke();
    // Small office/crusher shed
    drawIsoBoxAt(ctx, iso, 0.1, 0.66, 0.42, 0.88, 4, 10, def.wallColor, def.roofColor);
    return;
  }

  // Deep Shaft / Drift / Open-Pit Mine
  const shaft = iso(0.42, 0.42, 4);
  ctx.fillStyle = pitFill;
  ctx.beginPath();
  ctx.ellipse(shaft.x, shaft.y, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mine rail tracks running toward ore pile
  const railEnd = iso(0.84, 0.78, 4);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(shaft.x - 2, shaft.y + 1);
  ctx.lineTo(railEnd.x - 2, railEnd.y + 1);
  ctx.moveTo(shaft.x + 2, shaft.y - 1);
  ctx.lineTo(railEnd.x + 2, railEnd.y - 1);
  ctx.stroke();

  // Distinct ore heap + loaded ore cart
  const heapPt = iso(0.72, 0.68, 4);
  drawOreHeap(ctx, heapPt.x, heapPt.y, 11, 7, heapA, heapB, flecks);

  // Hoist headframe & winding wheel
  const hTopY = shaft.y - 28 - tier * 5;
  ctx.strokeStyle = towerCol;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(shaft.x - 9, shaft.y);
  ctx.lineTo(shaft.x, hTopY);
  ctx.lineTo(shaft.x + 9, shaft.y);
  ctx.moveTo(shaft.x - 5, shaft.y - 12);
  ctx.lineTo(shaft.x + 5, shaft.y - 12);
  ctx.stroke();

  ctx.strokeStyle = def.accentColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(shaft.x, hTopY + 4, 4.2, 0, Math.PI * 2);
  ctx.stroke();

  // Crusher / hoist engine house
  drawIsoBoxAt(ctx, iso, 0.08, 0.56, 0.38, 0.88, 4, 12 + tier * 2, def.wallColor, def.roofColor);
  void cx;
  void cy;
}

function drawAgricultureVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): void {
  const iso = makeIsoPt(pTop, pRight, pLeft);

  if (arch === 'farm_fishery') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#92400e', '#78350f');
    // Water slip + wooden plank pier + fishing boat
    const waterA = iso(0.5, 0.55, 4);
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.ellipse(waterA.x, waterA.y, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    drawIsoBoxAt(ctx, iso, 0.1, 0.14, 0.48, 0.72, 4, 11 + tier * 2, def.wallColor, def.roofColor);
    // Boat hull + mast + fish crates
    const boat = iso(0.68, 0.62, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(boat.x - 10, boat.y);
    ctx.lineTo(boat.x + 10, boat.y - 3);
    ctx.lineTo(boat.x + 6, boat.y + 4);
    ctx.lineTo(boat.x - 6, boat.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(boat.x, boat.y);
    ctx.lineTo(boat.x, boat.y - 15);
    ctx.lineTo(boat.x + 8, boat.y - 8);
    ctx.stroke();
    return;
  }

  if (arch === 'farm_greenhouse') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#64748b', '#475569');
    const h = 18 + (tier - 1) * 5;
    // Plant beds visible inside translucent glasshouse
    for (let r = 0; r < 3; r++) {
      const p0 = iso(0.2 + r * 0.25, 0.2, 4);
      const p1 = iso(0.2 + r * 0.25, 0.8, 4);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    const g = drawIsoBoxAt(ctx, iso, 0.1, 0.1, 0.9, 0.9, 4, h, 'rgba(125,211,252,0.52)', 'rgba(186,230,253,0.68)', '#e0f2fe');
    drawGableRoof(ctx, g.top, g.right, g.bottom, g.left, h, '#7dd3fc', '#bae6fd', '#f8fafc', 10);
    return;
  }

  if (arch === 'farm_ranch') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 3, '#65a30d', '#4d7c0f');
    // White fenced pasture + barn + dairy cows/chickens
    const pA = iso(0.14, 0.42, 3);
    const pB = iso(0.88, 0.42, 3);
    const pC = iso(0.88, 0.88, 3);
    const pD = iso(0.14, 0.88, 3);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.lineTo(pC.x, pC.y);
    ctx.lineTo(pD.x, pD.y);
    ctx.closePath();
    ctx.stroke();
    // Red-roof livestock barn
    const barn = drawIsoBoxAt(ctx, iso, 0.12, 0.1, 0.56, 0.44, 3, 13 + tier * 2, '#dc2626', '#991b1b');
    drawGableRoof(ctx, barn.top, barn.right, barn.bottom, barn.left, 13 + tier * 2, '#991b1b', '#dc2626', '#fef3c7', 9);
    // Silver milk tank on dairy ranch
    if (!def.id.includes('poultry')) {
      const tank = iso(0.72, 0.24, 3);
      drawCylinderTank(ctx, tank.x, tank.y, 5, 11, '#e2e8f0', '#0284c7', true);
    }
    // Spotted cattle / livestock dots in paddock
    for (const [u, v] of [[0.35, 0.66], [0.62, 0.62], [0.54, 0.78]]) {
      const cow = iso(u, v, 3);
      ctx.fillStyle = def.id.includes('poultry') ? '#fef9c3' : '#f8fafc';
      ctx.fillRect(cow.x - 3, cow.y - 3, 5, 3);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cow.x - 1, cow.y - 3, 2, 2);
    }
    return;
  }

  if (arch === 'farm_rubber' || arch === 'farm_bamboo' || arch === 'farm_orchard' || arch === 'forestry_lot') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 3, '#4d7c0f', '#365314');
    if (arch === 'farm_bamboo') {
      // Segmented green bamboo stalks
      for (const [u, v] of [[0.25, 0.3], [0.45, 0.22], [0.7, 0.35], [0.3, 0.65], [0.6, 0.62], [0.75, 0.75]]) {
        const pt = iso(u, v, 3);
        ctx.strokeStyle = '#16a34a';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x, pt.y - 20 - tier * 3);
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.ellipse(pt.x, pt.y - 21 - tier * 3, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (arch === 'farm_rubber') {
      // White-barked tapped rubber trees with yellow latex cups + curing shed
      drawIsoBoxAt(ctx, iso, 0.62, 0.14, 0.9, 0.46, 3, 10, def.wallColor, def.roofColor);
      for (const [u, v] of [[0.22, 0.28], [0.38, 0.52], [0.24, 0.74], [0.62, 0.68]]) {
        const pt = iso(u, v, 3);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(pt.x - 2, pt.y - 16, 4, 16);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 18, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(pt.x + 1, pt.y - 7, 3, 3.5);
      }
      return;
    }

    // Orchard / tea terraces / silviculture timber lot
    const treeCol = def.id.includes('tea') ? '#15803d' : '#22c55e';
    const fruitCol = def.id.includes('tea') ? '#a3e635' : def.accentColor;
    for (const u of [0.22, 0.5, 0.78]) {
      for (const v of [0.26, 0.56, 0.8]) {
        if (arch === 'forestry_lot' && u > 0.6 && v < 0.4) continue;
        const pt = iso(u, v, 3);
        drawTreeCluster(ctx, pt.x, pt.y, arch === 'forestry_lot' ? 6 : 5, treeCol);
        if (arch === 'farm_orchard') {
          ctx.fillStyle = fruitCol;
          ctx.fillRect(pt.x - 2, pt.y - 7, 2, 2);
          ctx.fillRect(pt.x + 2, pt.y - 5, 2, 2);
        }
      }
    }
    if (arch === 'forestry_lot') {
      // Stacked log pile
      const pile = iso(0.75, 0.25, 3);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(pile.x - 8, pile.y - 5, 16, 5);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pile.x - 8, pile.y - 5, 3, 5);
    } else {
      drawIsoBoxAt(ctx, iso, 0.08, 0.08, 0.34, 0.34, 3, 9, def.wallColor, def.roofColor);
    }
    return;
  }

  if (arch === 'farm_forager') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 3, '#4d7c0f', '#3f6212');
    drawTreeCluster(ctx, cx - 10, cy - 2, 7, '#15803d');
    drawTreeCluster(ctx, cx + 10, cy - 4, 6, '#22c55e');
    drawIsoBoxAt(ctx, iso, 0.3, 0.35, 0.72, 0.74, 3, 9, '#a16207', '#65a30d');
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(cx - 12, cy - 5, 2.5, 2.5);
    ctx.fillRect(cx + 8, cy - 7, 2.5, 2.5);
    return;
  }

  // farm_crop (plowed rows + red/timber farm barn + grain bin)
  drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 3, '#654321', '#4a3219');
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const x1 = pTop.x + (pLeft.x - pTop.x) * t + 5;
    const y1 = pTop.y + (pLeft.y - pTop.y) * t - 2;
    const x2 = pRight.x + (pBottom.x - pRight.x) * t - 5;
    const y2 = pRight.y + (pBottom.y - pRight.y) * t - 4;
    ctx.strokeStyle = '#3b2613';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.fillStyle = def.accentColor;
    for (let s = 1; s <= 4; s++) {
      const k = s / 5;
      ctx.beginPath();
      ctx.arc(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const barn = drawIsoBoxAt(ctx, iso, 0.1, 0.1, 0.42, 0.42, 3, 10, def.wallColor, def.roofColor);
  drawGableRoof(ctx, barn.top, barn.right, barn.bottom, barn.left, 10, def.roofColor, def.wallColor, '#fde047', 7);
  if (tier >= 2) {
    const silo = iso(0.55, 0.2, 3);
    drawCylinderTank(ctx, silo.x, silo.y, 4.5, 13, '#d6d3d1', '#b45309', true);
  }
}

function drawFactoryVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): void {
  const iso = makeIsoPt(pTop, pRight, pLeft);
  drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#64748b', '#475569');

  const isLarge = Boolean(def.isLargeFactory) || def.width >= 3 || def.height >= 3;
  const h = (isLarge ? 26 : 19) + (tier - 1) * 7;

  if (arch === 'fac_grain_mill') {
    const isWindmill = def.id === 'wind_millhouse';
    const box = drawIsoBoxAt(ctx, iso, 0.16, 0.16, 0.84, 0.84, 4, h, def.wallColor, def.roofColor);
    drawGableRoof(ctx, box.top, box.right, box.bottom, box.left, h, def.roofColor, def.wallColor, '#fde047', 10);
    if (isWindmill) {
      // Classic wooden windmill sails
      const sailC = { x: cx, y: cy - h - 8 };
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sailC.x - 15, sailC.y - 11);
      ctx.lineTo(sailC.x + 15, sailC.y + 13);
      ctx.moveTo(sailC.x + 15, sailC.y - 11);
      ctx.lineTo(sailC.x - 15, sailC.y + 13);
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(sailC.x - 15, sailC.y - 10, 7, 5);
      ctx.fillRect(sailC.x + 8, sailC.y - 10, 7, 5);
    } else {
      // Grain / flour cylindrical hoppers + waterwheel if waterwheel gristmill
      const t1 = iso(0.76, 0.3, 4);
      drawCylinderTank(ctx, t1.x, t1.y, 6, h + 6, '#e2e8f0', '#f59e0b', true);
      if (def.id.includes('waterwheel')) {
        const w = iso(0.18, 0.72, 4);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(w.x, w.y - 6, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    return;
  }

  if (arch === 'fac_sawmill') {
    // Timber shed + stacked lumber planks + circular sawblade
    const shed = drawIsoBoxAt(ctx, iso, 0.12, 0.12, 0.68, 0.78, 4, h - 2, def.wallColor, def.roofColor);
    drawGableRoof(ctx, shed.top, shed.right, shed.bottom, shed.left, h - 2, def.roofColor, def.wallColor, '#f59e0b', 8);
    // Steel circular sawblade disc at side bay
    const saw = iso(0.72, 0.76, 4);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(saw.x, saw.y - 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(saw.x, saw.y - 8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Stacked timber planks
    const stk = iso(0.78, 0.36, 4);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(stk.x - 8, stk.y - 6, 15, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(stk.x - 8, pileTopY(stk.y), 15, 2);
    return;
  }

  if (arch === 'fac_bakery') {
    const box = drawIsoBoxAt(ctx, iso, 0.12, 0.12, 0.88, 0.88, 4, h, def.wallColor, def.roofColor);
    drawGableRoof(ctx, box.top, box.right, box.bottom, box.left, h, def.roofColor, def.wallColor, '#fb923c', 9);
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, 2, 2, 2, '#fef08a', '#fde68a');
    // Glowing brick oven hearth or stainless food vat
    const oven = iso(0.7, 0.84, 4);
    ctx.fillStyle = '#9a3412';
    ctx.beginPath();
    ctx.arc(oven.x, oven.y - 2, 6, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(oven.x - 2.5, oven.y - 5, 5, 3);
    // Small brick baker's chimney
    drawStack(ctx, cx + 6, cy - h - 10, 10, '#f97316');
    return;
  }

  if (arch === 'fac_textile') {
    // Sawtooth north-light skylight roof + colorful cloth rolls
    const box = drawIsoBoxAt(ctx, iso, 0.1, 0.12, 0.9, 0.88, 4, h, def.wallColor, def.roofColor);
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, 2, 3, 2, '#fde68a', '#bae6fd');
    for (let s = 0; s < 3; s++) {
      const sy = cy - h - 4 + (s - 1) * 5;
      ctx.fillStyle = s % 2 === 0 ? '#e0f2fe' : def.roofColor;
      ctx.beginPath();
      ctx.moveTo(cx - 16, sy);
      ctx.lineTo(cx - 6, sy - 8);
      ctx.lineTo(cx + 12, sy - 2);
      ctx.closePath();
      ctx.fill();
    }
    // Dyed fabric bolts in yard
    const yard = iso(0.76, 0.82, 4);
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(yard.x - 8, yard.y - 5, 5, 5);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(yard.x - 2, yard.y - 5, 5, 5);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(yard.x + 4, yard.y - 5, 5, 5);
    return;
  }

  if (arch === 'fac_paper') {
    const box = drawIsoBoxAt(ctx, iso, 0.1, 0.12, 0.72, 0.88, 4, h, def.wallColor, def.roofColor);
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, 2, 2, 2, '#e2e8f0', '#cbd5e1');
    // Cylindrical pulp digesters
    const d1 = iso(0.8, 0.34, 4);
    drawCylinderTank(ctx, d1.x, d1.y, 5.5, h + 4, '#cbd5e1', '#0ea5e9', true);
    // White finished paper rolls
    const roll = iso(0.76, 0.82, 4);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(roll.x - 4, roll.y - 4, 4, 0, Math.PI * 2);
    ctx.arc(roll.x + 4, roll.y - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    drawStack(ctx, cx - 6, cy - h - 2, 14 + tier * 3, def.accentColor);
    return;
  }

  if (arch === 'fac_brick') {
    // Terracotta tunnel kiln arches with orange glow + stacked red brick pallets
    const box = drawIsoBoxAt(ctx, iso, 0.12, 0.12, 0.88, 0.86, 4, h - 2, '#b45309', '#7c2d12');
    drawGableRoof(ctx, box.top, box.right, box.bottom, box.left, h - 2, '#7c2d12', '#b45309', '#f97316', 8);
    for (const k of [0.3, 0.62]) {
      const archPt = { x: box.left.x + (box.bottom.x - box.left.x) * k, y: box.left.y + (box.bottom.y - box.left.y) * k };
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.arc(archPt.x, archPt.y - 6, 4.5, Math.PI, 0);
      ctx.lineTo(archPt.x + 4.5, archPt.y);
      ctx.lineTo(archPt.x - 4.5, archPt.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(archPt.x - 2, archPt.y - 5, 4, 4);
    }
    drawStack(ctx, cx - 5, cy - h - 6, 16 + tier * 3, '#ea580c');
    drawStack(ctx, cx + 8, cy - h - 4, 14 + tier * 3, '#f97316');
    return;
  }

  if (arch === 'fac_cement') {
    // Inclined rotary cement kiln cylinder + twin tall grey clinker silos
    drawIsoBoxAt(ctx, iso, 0.1, 0.56, 0.45, 0.88, 4, 15, '#94a3b8', '#475569');
    const s1 = iso(0.24, 0.26, 4);
    const s2 = iso(0.42, 0.22, 4);
    drawCylinderTank(ctx, s1.x, s1.y, 6, h + 8, '#cbd5e1', '#f59e0b', true);
    drawCylinderTank(ctx, s2.x, s2.y, 6, h + 10, '#94a3b8', '#f59e0b', true);
    // Rotary kiln drum across yard
    const kA = iso(0.35, 0.62, 12);
    const kB = iso(0.84, 0.42, 16);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(kA.x, kA.y);
    ctx.lineTo(kB.x, kB.y);
    ctx.stroke();
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo((kA.x + kB.x) * 0.5 - 3, (kA.y + kB.y) * 0.5 - 3);
    ctx.lineTo((kA.x + kB.x) * 0.5 + 3, (kA.y + kB.y) * 0.5 + 3);
    ctx.stroke();
    drawStack(ctx, kB.x, kB.y - 2, 16 + tier * 3, '#cbd5e1');
    return;
  }

  if (arch === 'fac_glass') {
    // Annealing furnace dome + glistening cyan glass pane racks
    const box = drawIsoBoxAt(ctx, iso, 0.12, 0.14, 0.78, 0.84, 4, h - 2, def.wallColor, '#0284c7');
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h - 2, 2, 2, 2, '#7dd3fc', '#bae6fd');
    const domePt = iso(0.45, 0.45, 4 + h - 2);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(domePt.x, domePt.y, 9, Math.PI, 0);
    ctx.fill();
    // Stacked float glass sheets
    const rack = iso(0.84, 0.7, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(rack.x - 5, rack.y - 11, 10, 11);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rack.x - 5, rack.y - 11, 10, 11);
    drawStack(ctx, cx - 8, cy - h - 2, 15 + tier * 3, '#38bdf8');
    return;
  }

  if (arch === 'fac_chemical') {
    // Spherical pressure vessels + vertical distillation columns + pipe bridge
    drawIsoBoxAt(ctx, iso, 0.1, 0.12, 0.52, 0.62, 4, h - 2, '#cbd5e1', '#0f766e');
    const sp1 = iso(0.72, 0.28, 4);
    const sp2 = iso(0.76, 0.68, 4);
    // Spherical tank
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(sp1.x, sp1.y - 10, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(sp1.x - 8, sp1.y - 11, 16, 2);
    // Distillation column
    drawCylinderTank(ctx, sp2.x, sp2.y, 5, h + 10, '#94a3b8', '#a3e635', false);
    drawStack(ctx, cx - 10, cy - h - 2, 14 + tier * 3, '#10b981');
    return;
  }

  if (arch === 'fac_pharma') {
    // Cleanroom Biotech & Pharma Lab (crisp white/teal modules + bioreactor tanks + HEPA vents, NO hospital cross!)
    const main = drawIsoBoxAt(ctx, iso, 0.1, 0.14, 0.88, 0.86, 4, h, '#f1f5f9', '#0f766e', '#5eead4');
    drawWindowsGrid(ctx, main.left, main.bottom, main.right, h, 3, Math.max(2, def.height), Math.max(2, def.width), '#5eead4', '#99f6e4');
    // Cleanroom rooftop HEPA air units + stainless sterile bioreactor vats
    const v1 = iso(0.32, 0.34, 4 + h);
    const v2 = iso(0.54, 0.34, 4 + h);
    drawCylinderTank(ctx, v1.x, v1.y, 4.5, 9, '#e2e8f0', '#14b8a6', true);
    drawCylinderTank(ctx, v2.x, v2.y, 4.5, 9, '#e2e8f0', '#14b8a6', true);
    drawIsoBoxAt(ctx, iso, 0.56, 0.56, 0.84, 0.84, 4 + h, 7, '#0d9488', '#ccfbf1');
    return;
  }

  if (arch === 'fac_mint') {
    // Bullion Mint & Assay Refinery (NOT a bank!) — armored vault block + gold bullion pallets + furnace stack
    const vault = drawIsoBoxAt(ctx, iso, 0.12, 0.14, 0.86, 0.86, 4, h, '#94a3b8', '#78350f', '#fbbf24');
    drawWindowsGrid(ctx, vault.left, vault.bottom, vault.right, h, 2, 2, 2, '#fef08a', '#facc15');
    // Armored vault security bay
    const bay = iso(0.5, 0.86, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bay.x - 6, bay.y - 10, 12, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(bay.x, bay.y - 5, 3, 0, Math.PI * 2);
    ctx.fill();
    // Assay furnace stack + stacked gold/silver ingots outside
    drawStack(ctx, cx - 10, cy - h - 2, 14 + tier * 3, '#fbbf24');
    const pal = iso(0.84, 0.72, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(pal.x - 6, pal.y - 4, 12, 4);
    return;
  }

  if (arch === 'fac_electronics') {
    // Semiconductor Cleanroom Wafer Fab (NOT a corporate office tower!)
    const fab = drawIsoBoxAt(ctx, iso, 0.08, 0.1, 0.92, 0.9, 4, h, '#e2e8f0', '#0f172a', '#38bdf8');
    drawWindowsGrid(ctx, fab.left, fab.bottom, fab.right, h, 2, Math.max(2, def.height), Math.max(2, def.width), '#38bdf8', '#0ea5e9');
    // Cleanroom ducting & silicon wafer dome on roof
    const dome = iso(0.45, 0.45, 4 + h);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(dome.x, dome.y - 2, 14, 7, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Silver HVAC cleanroom scrubber banks
    drawIsoBoxAt(ctx, iso, 0.65, 0.2, 0.86, 0.45, 4 + h, 7, '#cbd5e1', '#64748b');
    drawIsoBoxAt(ctx, iso, 0.18, 0.65, 0.42, 0.86, 4 + h, 7, '#cbd5e1', '#64748b');
    return;
  }

  if (arch === 'fac_battery_solar') {
    // Clean-tech battery & solar/turbine manufacturing hall with rooftop PV array & cyan cell pods
    const hall = drawIsoBoxAt(ctx, iso, 0.08, 0.1, 0.92, 0.9, 4, h, '#cbd5e1', '#1e3a8a', '#38bdf8');
    drawWindowsGrid(ctx, hall.left, hall.bottom, hall.right, h, 2, Math.max(2, def.height), Math.max(2, def.width), '#7dd3fc', '#38bdf8');
    // Rooftop solar panel ribs
    for (let i = 0; i < 3; i++) {
      const pA = iso(0.2 + i * 0.24, 0.25, 4 + h + 1);
      const pB = iso(0.32 + i * 0.24, 0.72, 4 + h + 1);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    // Staged energy cell pods / wind blade in front bay
    const bay = iso(0.76, 0.84, 4);
    ctx.fillStyle = '#06b6d4';
    ctx.fillRect(bay.x - 9, bay.y - 6, 7, 6);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(bay.x, bay.y - 6, 7, 6);
    return;
  }

  if (arch === 'fac_auto') {
    // Automotive & Machinery Plant with sawtooth roof bays & finished chassis parked outside
    const hall = drawIsoBoxAt(ctx, iso, 0.08, 0.08, 0.86, 0.78, 4, h, '#94a3b8', '#1e293b', '#f59e0b');
    drawWindowsGrid(ctx, hall.left, hall.bottom, hall.right, h, 2, Math.max(2, def.height), Math.max(2, def.width), '#bae6fd', '#38bdf8');
    // Staged cars / trucks on apron
    for (const u of [0.28, 0.56]) {
      const car = iso(u, 0.88, 4);
      ctx.fillStyle = u < 0.4 ? '#ef4444' : '#38bdf8';
      ctx.fillRect(car.x - 5, car.y - 5, 10, 4.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(car.x - 4, car.y - 1, 2.5, 2);
      ctx.fillRect(car.x + 2, car.y - 1, 2.5, 2);
    }
    drawStack(ctx, cx - 10, cy - h - 2, 13 + tier * 3, '#f59e0b');
    return;
  }

  if (arch === 'fac_recycling') {
    // Green eco-sorting hall + colored recycling bins & compactor chute
    const hall = drawIsoBoxAt(ctx, iso, 0.1, 0.12, 0.78, 0.82, 4, h - 3, '#cbd5e1', '#15803d', '#86efac');
    drawWindowsGrid(ctx, hall.left, hall.bottom, hall.right, h - 3, 1, 2, 2, '#bbf7d0', '#86efac');
    const bins = iso(0.84, 0.66, 4);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(bins.x - 7, bins.y - 6, 5, 6);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(bins.x - 1, bins.y - 6, 5, 6);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(bins.x + 5, bins.y - 6, 5, 6);
    return;
  }

  if (arch === 'fac_smithy') {
    const shop = drawIsoBoxAt(ctx, iso, 0.14, 0.14, 0.86, 0.86, 4, h - 2, def.wallColor, def.roofColor);
    drawGableRoof(ctx, shop.top, shop.right, shop.bottom, shop.left, h - 2, def.roofColor, def.wallColor, '#f97316', 9);
    const hearth = iso(0.48, 0.86, 4);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(hearth.x - 5, hearth.y - 7, 10, 7);
    drawStack(ctx, cx + 6, cy - h - 4, 15 + tier * 3, '#f97316');
    return;
  }

  // fac_smelter (Heavy Blast Furnaces, glowing slag ladle, I-beam stack & gantry crane)
  const mill = drawIsoBoxAt(ctx, iso, 0.08, 0.1, 0.88, 0.88, 4, h, def.wallColor, def.roofColor, '#f97316');
  drawWindowsGrid(ctx, mill.left, mill.bottom, mill.right, h, 2, Math.max(2, def.height), Math.max(2, def.width), '#fb923c', '#fde047');
  // Molten furnace glow slot
  const slot = iso(0.45, 0.88, 4);
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(slot.x - 7, slot.y - 9, 14, 8);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(slot.x - 4, slot.y - 6, 8, 4);
  // Blast furnace towers + tall heavy smokestacks
  const bf = iso(0.32, 0.34, 4 + h);
  drawCylinderTank(ctx, bf.x, bf.y, 7, 16 + tier * 3, '#475569', '#f97316', true);
  drawStack(ctx, cx - 10, cy - h - 2, 20 + tier * 4, '#ef4444');
  drawStack(ctx, cx + 10, cy - h + 2, 24 + tier * 4, '#f59e0b');
  if (tier >= 2) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy - h - 18);
    ctx.lineTo(cx + 20, cy - h - 18);
    ctx.stroke();
  }
}

function drawStorageVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): void {
  const iso = makeIsoPt(pTop, pRight, pLeft);
  drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#64748b', '#475569');

  if (arch === 'stor_granary') {
    const cols = Math.max(1, Math.min(2, def.width));
    const rows = Math.max(2, Math.min(4, def.height));
    const siloH = 21 + (tier - 1) * 6;
    for (let u = 0; u < cols; u++) {
      for (let v = 0; v < rows; v++) {
        const pt = iso((u + 0.5) / cols * 0.78 + 0.11, (v + 0.5) / rows * 0.78 + 0.11, 4);
        drawCylinderTank(ctx, pt.x, pt.y, 8, siloH, def.wallColor, def.accentColor, true);
      }
    }
    return;
  }

  if (arch === 'stor_cold') {
    // Frost-white & ice-blue insulated cold chain facility + rooftop condenser fans
    const h = 20 + (tier - 1) * 5;
    drawIsoBoxAt(ctx, iso, 0.08, 0.08, 0.92, 0.92, 4, h, '#e0f2fe', '#0284c7', '#bae6fd');
    for (const u of [0.34, 0.66]) {
      const fan = iso(u, 0.5, 4 + h);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(fan.x, fan.y, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const dock = iso(0.5, 0.92, 4);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(dock.x - 8, dock.y - 10, 16, 10);
    return;
  }

  if (arch === 'stor_freight_yard') {
    // Open intermodal shipping container stacks + yellow gantry crane
    const colors = ['#dc2626', '#0284c7', '#d97706', '#059669'];
    const stacks = Math.max(1, tier);
    for (let idx = 0; idx < 2; idx++) {
      for (let lvl = 0; lvl < stacks; lvl++) {
        drawIsoBoxAt(
          ctx,
          iso,
          0.16 + idx * 0.36,
          0.26,
          0.44 + idx * 0.36,
          0.74,
          4 + lvl * 7,
          6.5,
          colors[(idx + lvl) % colors.length],
          shade(colors[(idx + lvl) % colors.length], 16)
        );
      }
    }
    const gL = iso(0.1, 0.5, 4);
    const gR = iso(0.9, 0.5, 4);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(gL.x, gL.y);
    ctx.lineTo(gL.x, gL.y - 24 - tier * 4);
    ctx.lineTo(gR.x, gR.y - 24 - tier * 4);
    ctx.lineTo(gR.x, gR.y);
    ctx.stroke();
    return;
  }

  // stor_warehouse
  const h = (def.width >= 3 ? 23 : 18) + (tier - 1) * 5;
  const box = drawIsoBoxAt(ctx, iso, 0.08, 0.08, 0.92, 0.92, 4, h, def.wallColor, def.roofColor, '#e2e8f0');
  const bays = Math.max(1, Math.min(4, Math.max(def.width, def.height)));
  for (let i = 1; i <= bays; i++) {
    const t = i / (bays + 1);
    const bx = box.left.x + (box.bottom.x - box.left.x) * t;
    const by = box.left.y + (box.bottom.y - box.left.y) * t;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 4.5, by - 10, 9, 10);
    ctx.fillStyle = def.accentColor;
    ctx.fillRect(bx - 4.5, by - 11, 9, 2);
  }
  void cx;
  void cy;
}

function drawUtilityVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): boolean {
  const iso = makeIsoPt(pTop, pRight, pLeft);

  if (arch === 'util_substation') {
    // High-voltage transformer yard & grid battery banks (NO cooling towers!)
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#475569', '#334155');
    // Transformer bays / grid battery packs
    const count = Math.max(2, Math.min(4, Math.max(def.width, def.height)));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const u = def.width >= def.height ? t : 0.45;
      const v = def.width >= def.height ? 0.52 : t;
      const box = drawIsoBoxAt(ctx, iso, u - 0.14, v - 0.14, u + 0.14, v + 0.14, 4, 13 + tier * 2, '#cbd5e1', '#38bdf8', '#0ea5e9');
      const pt = { x: (box.left.x + box.bottom.x) * 0.5, y: (box.left.y + box.bottom.y) * 0.5 };
      // Glowing cyan charge indicator bar
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(pt.x - 4, pt.y - 8, 8, 2.5);
    }
    // Porcelain insulator gantry towers + overhead copper busbars
    const p1 = iso(0.22, 0.25, 4);
    const p2 = iso(0.78, 0.25, 4);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p1.x, p1.y - 26);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y - 26);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y - 24);
    ctx.lineTo(p2.x, p2.y - 24);
    ctx.stroke();
    return true;
  }

  if (arch === 'util_thermal') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#475569', '#334155');
    drawIsoBoxAt(ctx, iso, 0.12, 0.48, 0.88, 0.88, 4, 16 + tier * 4, def.wallColor, def.roofColor);
    const towers = tier >= 2 ? [-13, 0, 13] : [-10, 10];
    for (const dx of towers) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(cx + dx - 7, cy - 12);
      ctx.quadraticCurveTo(cx + dx - 4, cy - 28 - tier * 4, cx + dx - 5, cy - 40 - tier * 4);
      ctx.lineTo(cx + dx + 5, cy - 40 - tier * 4);
      ctx.quadraticCurveTo(cx + dx + 4, cy - 28 - tier * 4, cx + dx + 7, cy - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx + dx - 5, cy - 39 - tier * 4, 10, 2.5);
    }
    return true;
  }

  if (arch === 'util_nuclear') {
    // Ribbed white containment dome + twin hyperbolic cooling towers
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 5, '#64748b', '#334155');
    const dome = iso(0.32, 0.65, 5);
    drawCylinderTank(ctx, dome.x, dome.y, 13, 18 + tier * 3, '#f8fafc', '#38bdf8', true);
    for (const u of [0.64, 0.84]) {
      const tw = iso(u, 0.34, 5);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(tw.x - 9, tw.y);
      ctx.quadraticCurveTo(tw.x - 5, tw.y - 26, tw.x - 7, tw.y - 42 - tier * 4);
      ctx.lineTo(tw.x + 7, tw.y - 42 - tier * 4);
      ctx.quadraticCurveTo(tw.x + 5, tw.y - 26, tw.x + 9, tw.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(tw.x - 7, tw.y - 40 - tier * 4, 14, 3);
    }
    return true;
  }

  if (arch === 'util_clean_core') {
    // Clean energy torus + water moat + solar petals
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 5, '#0284c7', '#0369a1');
    const c = iso(0.5, 0.5, 5);
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 4, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 7, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 16 - tier * 3, 10, Math.PI, 0);
    ctx.fill();
    return true;
  }

  if (arch === 'util_scrubber') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#e2e8f0', '#64748b');
    const c = iso(0.5, 0.5, 4);
    drawCylinderTank(ctx, c.x, c.y, 10, 34 + tier * 5, '#e2e8f0', '#22c55e', true);
    drawCylinderTank(ctx, c.x, c.y - 12, 11.5, 4, '#10b981', '#86efac', false);
    return true;
  }

  if (arch === 'util_water_plant') {
    if (def.id === 'aqueduct_water_works') return false; // keeps stone aqueduct look
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#e2e8f0', '#94a3b8');
    for (const [u, v] of [[0.32, 0.45], [0.68, 0.55]]) {
      const b = iso(u, v, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 2, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - 3, 8.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawIsoBoxAt(ctx, iso, 0.25, 0.12, 0.62, 0.36, 4, 12 + tier * 2, '#f1f5f9', '#0284c7');
    return true;
  }

  // util_well, util_water_tower, util_wind, util_solar handled cleanly by existing AtlasGenerator paths
  return false;
}

function drawServiceOrCommercialVisual(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): boolean {
  const iso = makeIsoPt(pTop, pRight, pLeft);

  if (arch === 'com_market') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#d6b48c', '#78350f');
    const stalls = Math.max(1, Math.min(3, Math.max(def.width, def.height)));
    for (let i = 0; i < stalls; i++) {
      const t = (i + 0.5) / stalls;
      const u = def.width >= def.height ? t : 0.5;
      const v = def.width >= def.height ? 0.5 : t;
      const st = drawIsoBoxAt(ctx, iso, u - 0.16, v - 0.16, u + 0.16, v + 0.16, 4, 10 + tier * 2, '#fef3c7', def.roofColor);
      drawGableRoof(ctx, st.top, st.right, st.bottom, st.left, 10 + tier * 2, i % 2 === 0 ? '#dc2626' : '#0284c7', '#fef3c7', '#fde047', 6);
    }
    return true;
  }

  if (arch === 'srv_observatory') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#cbd5e1', '#64748b');
    const h = 16 + (tier - 1) * 4;
    drawIsoBoxAt(ctx, iso, 0.16, 0.16, 0.84, 0.84, 4, h, '#e2e8f0', '#475569');
    const c = iso(0.5, 0.5, 4 + h);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 13, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(c.x + 2, c.y - 6);
    ctx.lineTo(c.x + 12, c.y - 16);
    ctx.stroke();
    return true;
  }

  if (arch === 'srv_school' || arch === 'srv_library' || arch === 'srv_university') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#cbd5e1', '#64748b');
    const h = (arch === 'srv_university' ? 28 : 20) + (tier - 1) * 6;
    const box = drawIsoBoxAt(ctx, iso, 0.12, 0.12, 0.88, 0.88, 4, h, def.wallColor, def.roofColor, '#fde047');
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, arch === 'srv_university' ? 3 : 2, Math.max(2, def.height), Math.max(2, def.width), '#fef08a', '#fde68a');
    if (arch === 'srv_school') {
      drawGableRoof(ctx, box.top, box.right, box.bottom, box.left, h, def.roofColor, def.wallColor, '#fde047', 10);
      // School bell cupola
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - 4, cy - h - 22, 8, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(cx, cy - h - 29);
      ctx.lineTo(cx + 6, cy - h - 22);
      ctx.lineTo(cx - 6, cy - h - 22);
      ctx.closePath();
      ctx.fill();
    } else {
      // Rotunda dome for Library / University
      const d = iso(0.5, 0.5, 4 + h);
      ctx.fillStyle = arch === 'srv_university' ? '#0284c7' : def.accentColor;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 11, Math.PI, 0);
      ctx.fill();
    }
    return true;
  }

  if (arch === 'srv_clinic' || arch === 'srv_hospital') {
    drawPlinth(ctx, pTop, pRight, pBottom, pLeft, 4, '#f1f5f9', '#94a3b8');
    const h = (arch === 'srv_hospital' ? 30 : 18) + (tier - 1) * 6;
    const box = drawIsoBoxAt(ctx, iso, 0.1, 0.12, 0.9, 0.88, 4, h, '#f8fafc', '#cbd5e1', '#ef4444');
    drawWindowsGrid(ctx, box.left, box.bottom, box.right, h, arch === 'srv_hospital' ? 3 : 2, Math.max(2, def.height), Math.max(2, def.width), '#bae6fd', '#7dd3fc');
    const rx = cx;
    const ry = cy - 4 - h;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(rx - 2, ry - 6, 4, 12);
    ctx.fillRect(rx - 6, ry - 2, 12, 4);
    return true;
  }

  return false;
}

export function renderArchetypeBuilding(
  ctx: CanvasRenderingContext2D,
  arch: BuildingVisualArchetype,
  pTop: IsoPt,
  pRight: IsoPt,
  pBottom: IsoPt,
  pLeft: IsoPt,
  cx: number,
  cy: number,
  def: BuildingDef,
  tier: 1 | 2 | 3
): boolean {
  if (
    arch === 'res_cabin' ||
    arch === 'res_cottage' ||
    arch === 'res_rowhouse' ||
    arch === 'res_apartment' ||
    arch === 'res_tower' ||
    arch === 'res_arcology'
  ) {
    drawResidential(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
    return true;
  }

  if (arch.startsWith('mine_') || arch.startsWith('quarry_')) {
    drawMineOrQuarryVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
    return true;
  }

  if (arch.startsWith('farm_') || arch === 'forestry_lot') {
    drawAgricultureVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
    return true;
  }

  if (arch.startsWith('fac_')) {
    drawFactoryVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
    return true;
  }

  if (arch.startsWith('stor_')) {
    drawStorageVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
    return true;
  }

  if (arch.startsWith('util_')) {
    return drawUtilityVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
  }

  if (
    arch === 'com_market' ||
    arch === 'srv_observatory' ||
    arch === 'srv_school' ||
    arch === 'srv_library' ||
    arch === 'srv_university' ||
    arch === 'srv_clinic' ||
    arch === 'srv_hospital'
  ) {
    return drawServiceOrCommercialVisual(ctx, arch, pTop, pRight, pBottom, pLeft, cx, cy, def, tier);
  }

  return false;
}

function pileTopY(baseY: number): number {
  return baseY - 8;
}
