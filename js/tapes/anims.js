// 节目带里"代码画的动画"章节（js/tapes/show.js 的 type: "anim"）。每个动画是一个函数：
//   (ctx, t, dur, { tape, c, tr, lang }) → 画这一章第 t 秒的一帧；画布按 512 × 384 排版
// 美团那盘带子：没有留下任何真实画面，所以全是示意——界面、问题、数据都是编的，不画美团的界面和标志。
//   rag-docs      一万多份文档像纸片一样落进知识库
//   rag-embed     一份文档切成小块，每块变成向量空间里的一个点
//   rag-retrieve  来了一个问题：找出最近的几块，拼成带出处的回答
//   sop-form      SOP 自动化：一个 AI 光标自己登录、认页面、填表、提交，右边列出工具调用
import { FONT, MONO, rng } from './util.js';

const W = 512, H = 384;
const BG = '#0c1822', PAPER = '#f1e9d8', INK = 'rgba(60,70,80,0.45)', MUTED = '#8fa3b3', TEXT = '#e8eef2';
const CYAN = '#4fd1e8', CORAL = '#ff7a59', GREEN = '#7be495';
const clamp01 = (k) => Math.min(1, Math.max(0, k));
const ease = (k) => { k = clamp01(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const out = (k) => 1 - Math.pow(1 - clamp01(k), 3);
const lerp = (a, b, k) => a + (b - a) * k;
const L = (lang, zh, en) => (lang === 'zh' ? zh : en);

function bg(ctx) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(120,170,200,0.06)';
  for (let x = 0; x < W; x += 32) ctx.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 32) ctx.fillRect(0, y, W, 1);
}
function heading(ctx, text, x = 24, y = 34) {
  ctx.font = `700 15px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = MUTED;
  ctx.fillText(text, x, y);
}
function page(ctx, x, y, w, h, rot = 0, lines = 4, alpha = 1) { // 一张小纸：白底几道灰线
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = PAPER;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = INK;
  for (let i = 0; i < lines; i++) ctx.fillRect(-w / 2 + w * 0.15, -h / 2 + h * (0.2 + i * 0.17), w * (i === lines - 1 ? 0.45 : 0.7), Math.max(1.5, h * 0.05));
  ctx.restore();
}
function dot(ctx, x, y, r, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}
const typed = (s, t0, t1, t) => s.slice(0, Math.round(s.length * clamp01((t - t0) / (t1 - t0))));

// ---------- 向量空间：四团点（增值税 / 个税 / 发票 / 扣除），三段动画共用同一份 ----------
let SPACE = null;
function space() {
  if (SPACE) return SPACE;
  const r = rng(11), gauss = () => (r() + r() + r() - 1.5) / 1.5;
  const clusters = [
    { x: 300, y: 118, color: CYAN, zh: '增值税', en: 'VAT' },
    { x: 440, y: 150, color: CORAL, zh: '个人所得税', en: 'Income tax' },
    { x: 318, y: 262, color: GREEN, zh: '发票', en: 'Invoices' },
    { x: 438, y: 284, color: null, zh: '税前扣除', en: 'Deductions' }, // null = 带子的颜色
  ];
  const points = [];
  clusters.forEach((c, ci) => {
    for (let i = 0; i < 26; i++) points.push({ ci, x: c.x + gauss() * 34, y: c.y + gauss() * 26, ph: r() * 6.28 });
  });
  SPACE = { clusters, points };
  return SPACE;
}
const tint = (c, tape) => c.color || tape.color || '#f2c230';
function drawSpace(ctx, t, tape, lang, alpha = 1, labels = 1) {
  const { clusters, points } = space();
  for (const p of points) {
    const c = clusters[p.ci];
    dot(ctx, p.x + Math.sin(t * 0.8 + p.ph) * 1.5, p.y + Math.cos(t * 0.7 + p.ph) * 1.5, 2.6, tint(c, tape), 0.55 * alpha);
  }
  if (labels > 0) {
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    clusters.forEach((c) => {
      ctx.globalAlpha = labels * alpha * 0.9;
      ctx.fillStyle = tint(c, tape);
      ctx.fillText(L(lang, c.zh, c.en), c.x, c.y - 44);
    });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

// ---------- 1. 文档落进知识库 ----------
function ragDocs(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  heading(ctx, L(lang, '税务 · 法规文档', 'Tax & regulatory documents'));
  const bx = 146, by = 262, bw = 220, bh = 92, N = 40, spawn = dur * 0.7, r = rng(7);
  let landed = 0;
  const flying = [];
  for (let i = 0; i < N; i++) {
    const ts = (i * spawn) / N, x0 = 30 + r() * 452, rot0 = (r() - 0.5) * 1.6, tx = bx + 36 + r() * (bw - 72), fall = 1 + r() * 0.5;
    const k = (t - ts) / fall;
    if (k < 0) continue;
    if (k >= 1) { landed++; continue; }
    flying.push([lerp(x0, tx, ease(k)), lerp(-30, by + 18, k * k), rot0 * (1 - k) + Math.sin(t * 5 + i) * 0.12 * (1 - k)]);
  }
  // 箱子里已经落了多少：上沿露出一摞纸边
  const pile = Math.min(14, (landed / N) * 14);
  for (let j = 0; j < pile; j += 2) { ctx.fillStyle = j % 4 ? '#ddd3bf' : PAPER; ctx.fillRect(bx + 18 + (j % 3), by - j - 2, bw - 36, 2); }
  for (const [x, y, rot] of flying) page(ctx, x, y, 26, 34, rot);
  // 箱子正面（纸落到这儿就看不见了）
  ctx.fillStyle = '#22384b';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#2e4a62';
  ctx.fillRect(bx - 6, by - 6, bw + 12, 10);
  ctx.fillStyle = tape.color || '#f2c230';
  ctx.fillRect(bx + bw / 2 - 64, by + 30, 128, 30);
  ctx.fillStyle = '#16202a';
  ctx.font = `800 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(L(lang, '知识库', 'KNOWLEDGE BASE'), bx + bw / 2, by + 50);
  // 右上角计数
  const k = out(t / (dur * 0.8)), n = Math.round(10000 * k);
  ctx.textAlign = 'right';
  ctx.fillStyle = tape.color || '#f2c230';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText(n.toLocaleString('en-US') + (k >= 1 ? '+' : ''), W - 24, 70);
  ctx.fillStyle = MUTED;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(L(lang, '份文档', 'documents'), W - 24, 92);
  ctx.textAlign = 'left';
}

// 美团那盘的封面底图：只有向量空间里四团点，不带字
function ragCover(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  drawSpace(ctx, t, tape, lang, 1, 0);
}

// ---------- 2. 切块、变成向量 ----------
const CHUNKS = 5, PG = { x: 34, y: 96, w: 132, h: 180 };
function chunkTarget(j) { // 第 j 块落在哪一团的哪儿
  const { clusters } = space(), c = clusters[[3, 0, 3, 2, 1][j]];
  return [c.x + [-14, 10, 18, -8, 6][j], c.y + [8, -12, -10, 14, 4][j], c];
}
function ragEmbed(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  heading(ctx, L(lang, '切块 → 向量', 'Chunks → vectors'));
  drawSpace(ctx, t, tape, lang, clamp01((t - 0.3) / 1.5), clamp01((t - 3) / 1));
  const ch = PG.h / CHUNKS;
  ctx.globalAlpha = clamp01(t / 0.5);
  // 纸：还没飞走的块画出来，飞走的留个虚线框
  for (let j = 0; j < CHUNKS; j++) {
    const launch = 2 + j * 0.5, y = PG.y + j * ch;
    if (t < launch) {
      ctx.fillStyle = PAPER;
      ctx.fillRect(PG.x, y, PG.w, ch);
      ctx.fillStyle = INK;
      ctx.fillRect(PG.x + 14, y + ch * 0.28, PG.w * 0.72, 3);
      ctx.fillRect(PG.x + 14, y + ch * 0.62, PG.w * (j % 2 ? 0.5 : 0.64), 3);
    } else {
      ctx.strokeStyle = 'rgba(241,233,216,0.25)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(PG.x + 0.5, y + 0.5, PG.w - 1, ch - 1);
      ctx.setLineDash([]);
    }
  }
  // 切线：从左往右划过去
  const cut = clamp01((t - 0.8) / 1);
  ctx.strokeStyle = CORAL;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  for (let j = 1; j < CHUNKS; j++) {
    if (t >= 2 + (j - 1) * 0.5) continue;
    ctx.beginPath();
    ctx.moveTo(PG.x - 8, PG.y + j * ch);
    ctx.lineTo(PG.x - 8 + (PG.w + 16) * cut, PG.y + j * ch);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 1;
  // 飞出去的块：一边飞一边缩成一个点
  for (let j = 0; j < CHUNKS; j++) {
    const launch = 2 + j * 0.5, k = (t - launch) / 1.3;
    if (k < 0) continue;
    const [tx, ty, c] = chunkTarget(j), col = tint(c, tape);
    if (k < 1) {
      const e = ease(k), sx = PG.x + PG.w / 2, sy = PG.y + j * ch + ch / 2;
      const x = lerp(sx, tx, e), y = lerp(sy, ty, e) - Math.sin(e * Math.PI) * 50;
      const w = lerp(PG.w, 8, e), h = lerp(ch, 8, e);
      ctx.fillStyle = e < 0.6 ? PAPER : col;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, lerp(0, 4, e));
      ctx.fill();
    } else {
      const pulse = clamp01((k - 1) * 1.5);
      ctx.strokeStyle = col;
      ctx.globalAlpha = 1 - pulse;
      ctx.beginPath();
      ctx.arc(tx, ty, 5 + pulse * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      dot(ctx, tx, ty, 4.5, col);
    }
  }
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.fillText(L(lang, '向量空间：意思相近的挨得近', 'vector space: similar meanings sit close'), W - 22, H - 40);
  ctx.textAlign = 'left';
}

// ---------- 3. 提问 → 找最近的几块 → 带出处的回答 ----------
function ragRetrieve(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  const { points, clusters } = space(), col = tape.color || '#f2c230';
  const card = out((t - 4.8) / 0.8);
  drawSpace(ctx, t, tape, lang, 1 - card * 0.55, 1);
  // 问题框
  const q = L(lang, '这笔费用能在税前扣除吗？', 'Can this expense be deducted before tax?');
  ctx.fillStyle = 'rgba(232,238,242,0.08)';
  ctx.fillRect(24, 22, W - 48, 44);
  ctx.strokeStyle = 'rgba(232,238,242,0.35)';
  ctx.strokeRect(24.5, 22.5, W - 49, 43);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '提问', 'QUESTION'), 34, 36);
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = TEXT;
  const shown = typed(q, 0.3, 2, t);
  ctx.fillText(shown, 34, 58);
  if (t < 2.2 && Math.floor(t * 3) % 2 === 0) ctx.fillRect(36 + ctx.measureText(shown).width, 45, 9, 16);
  // 问题变成一个点，落进空间
  const Q = [clusters[3].x - 30, clusters[3].y - 30], drop = ease((t - 2.2) / 0.8);
  if (t > 2.2) {
    const x = lerp(260, Q[0], drop), y = lerp(66, Q[1], drop);
    dot(ctx, x, y, 6, '#ffffff');
    // 找最近的三个点
    if (t > 3) {
      const ring = clamp01((t - 3) / 1);
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - ring)) + ')';
      ctx.beginPath();
      ctx.arc(Q[0], Q[1], 8 + ring * 70, 0, Math.PI * 2);
      ctx.stroke();
      const near = points.map((p) => [Math.hypot(p.x - Q[0], p.y - Q[1]), p]).sort((a, b) => a[0] - b[0]).slice(0, 3);
      near.forEach(([, p], k) => {
        const on = clamp01((t - 3.3 - k * 0.35) / 0.3);
        if (on <= 0) return;
        const fly = ease((t - 4.9 - k * 0.15) / 0.9);
        const cx = 66 + k * 30, cy = 236 + 82; // 回答卡上的出处小标
        const x2 = lerp(p.x, cx, fly), y2 = lerp(p.y, cy, fly);
        ctx.globalAlpha = on * (1 - fly);
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(Q[0], Q[1]);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        dot(ctx, x2, y2, 5, col, on);
        if (fly < 0.2) {
          ctx.font = `800 12px ${FONT}`;
          ctx.fillStyle = col;
          ctx.globalAlpha = on;
          ctx.fillText(`[${k + 1}]`, p.x + 7, p.y - 6);
          ctx.globalAlpha = 1;
        }
      });
    }
  }
  // 回答卡：从下面升上来，字用灰条表示（不编具体的税务结论），后面挂着出处
  if (card > 0) {
    const y0 = lerp(H, 236, card); // 卡片底边停在 336，下面留给左下角的"示意动画"和时间码
    ctx.fillStyle = 'rgba(241,233,216,0.96)';
    ctx.fillRect(24, y0, W - 48, 100);
    ctx.fillStyle = '#16202a';
    ctx.font = `800 13px ${FONT}`;
    ctx.fillText(L(lang, '回答（附出处）', 'Answer, with sources'), 38, y0 + 22);
    const bars = [0.86, 0.74, 0.52];
    bars.forEach((w, i) => {
      const k = clamp01((t - 5.6 - i * 0.5) / 0.6);
      ctx.fillStyle = 'rgba(22,32,42,0.35)';
      ctx.fillRect(38, y0 + 36 + i * 16, (W - 160) * w * k, 7);
    });
    for (let k = 0; k < 3; k++) {
      if (t < 5.8 + k * 0.15) continue;
      ctx.fillStyle = col;
      ctx.fillRect(52 + k * 30, y0 + 73, 26, 18);
      ctx.fillStyle = '#16202a';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`[${k + 1}]`, 65 + k * 30, y0 + 86);
      ctx.textAlign = 'left';
    }
  }
}

// ---------- 4. SOP 自动化：AI 光标登录、认页面、填表；右边是工具调用的记录 ----------
const WIN = { x: 20, y: 44, w: 330, h: 300 };
function cursorAt(keys, t) { // keys = [[时间, x, y], …]：按时间在关键点之间平滑移动
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, x0, y0] = keys[i - 1], [t1, x1, y1] = keys[i], e = ease((t - t0) / (t1 - t0));
      return [lerp(x0, x1, e), lerp(y0, y1, e)];
    }
  }
  return keys[keys.length - 1].slice(1);
}
function drawCursor(ctx, x, y, click) {
  if (click > 0 && click < 1) {
    ctx.strokeStyle = `rgba(79,209,232,${1 - click})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 4 + click * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 18); ctx.lineTo(4.5, 14); ctx.lineTo(8, 21); ctx.lineTo(11, 20); ctx.lineTo(7.5, 13); ctx.lineTo(13.5, 13);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.stroke();
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.roundRect(12, 16, 20, 13, 3);
  ctx.fill();
  ctx.fillStyle = '#06222a';
  ctx.font = `800 9px ${FONT}`;
  ctx.fillText('AI', 16, 26);
  ctx.restore();
}
function field(ctx, x, y, w, h, text, { label = '', mark = 0 } = {}) {
  if (label) { ctx.fillStyle = '#5b6672'; ctx.font = `600 11px ${FONT}`; ctx.fillText(label, x, y - 5); }
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#b8c0c8';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (mark > 0) { // 认出来了：青色虚线框
    ctx.globalAlpha = mark;
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#1d2733';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(text, x + 8, y + h / 2 + 4.5);
}
function sopForm(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  const col = tape.color || '#f2c230';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText('MCP + Skills · SOP', 22, 30);
  // 窗口
  const { x: wx, y: wy, w: ww, h: wh } = WIN;
  ctx.fillStyle = '#e9edf1';
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = '#c9d1d9';
  ctx.fillRect(wx, wy, ww, 22);
  [CORAL, col, GREEN].forEach((c, i) => dot(ctx, wx + 12 + i * 13, wy + 11, 4, c));
  ctx.fillStyle = '#fff';
  ctx.fillRect(wx + 56, wy + 5, ww - 66, 12);
  ctx.fillStyle = '#7d8893';
  ctx.font = `600 9px ${MONO}`;
  ctx.fillText('portal.example', wx + 62, wy + 14);
  const cx = wx + ww / 2;
  const login = t < 3.3, fade = login ? 1 - clamp01((t - 3.1) / 0.2) : clamp01((t - 3.3) / 0.3);
  ctx.globalAlpha = fade;
  let keys, clicks;
  if (login) {
    ctx.fillStyle = '#1d2733';
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(L(lang, '登录', 'Sign in'), cx, wy + 66);
    ctx.textAlign = 'left';
    field(ctx, cx - 100, wy + 98, 200, 26, typed('tax-agent', 1.0, 1.5, t), { label: L(lang, '账号', 'Account') });
    field(ctx, cx - 100, wy + 146, 200, 26, typed('••••••••', 2.1, 2.5, t), { label: L(lang, '密码', 'Password') });
    const pressed = t > 2.9 && t < 3.15;
    ctx.fillStyle = pressed ? '#1f6f86' : '#2b8aa6';
    ctx.fillRect(cx - 50, wy + 196, 100, 28);
    ctx.fillStyle = '#fff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(L(lang, '登录', 'Sign in'), cx, wy + 214);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = '#1d2733';
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(L(lang, '申报表（示例）', 'Filing form (sample)'), wx + 18, wy + 52);
    const rows = [
      [L(lang, '纳税人', 'Taxpayer'), L(lang, '示例科技有限公司', 'Example Tech Co.')],
      [L(lang, '税号', 'Tax ID'), '91XXXXXXXXXXXXXXXX'],
      [L(lang, '所属期', 'Period'), L(lang, '2026 年第 1 季度', '2026 Q1')],
      [L(lang, '金额', 'Amount'), '12,345.00'],
    ];
    const scan = clamp01((t - 3.5) / 1.4), top = wy + 70, step = 40;
    rows.forEach(([lab, val], i) => {
      const y = top + i * step, seen = clamp01((scan * (rows.length + 0.5) - i) * 2);
      const v = typed(val, 5.7 + i * 0.75, 6.25 + i * 0.75, t);
      ctx.fillStyle = '#4c5762';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(lab, wx + 18, y + 18);
      field(ctx, wx + 92, y + 2, ww - 112, 24, v, { mark: t < 8.7 ? seen : 0 });
    });
    if (scan > 0 && scan < 1) { // 认页面：一条青色的扫描线
      ctx.fillStyle = 'rgba(79,209,232,0.55)';
      ctx.fillRect(wx + 6, top - 6 + scan * rows.length * step, ww - 12, 2);
    }
    const sent = t > 9.05;
    ctx.fillStyle = sent ? '#2f9a5b' : t > 8.85 ? '#1f6f86' : '#2b8aa6';
    ctx.fillRect(wx + ww - 120, wy + 244, 100, 28);
    ctx.fillStyle = '#fff';
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(sent ? L(lang, '✓ 已提交', '✓ Submitted') : L(lang, '提交', 'Submit'), wx + ww - 70, wy + 262);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;
  // 光标的路线和点击
  keys = [[0, wx + ww - 20, wy + wh - 20], [0.8, cx - 40, wy + 111], [1.7, cx - 40, wy + 111], [2, cx - 40, wy + 159], [2.6, cx - 40, wy + 159], [2.9, cx, wy + 210],
    [3.4, cx, wy + 210], [4.9, wx + ww - 40, wy + 80], [5.6, wx + 180, wy + 84], [6.35, wx + 180, wy + 124], [7.1, wx + 180, wy + 164], [7.85, wx + 180, wy + 204],
    [8.85, wx + ww - 70, wy + 258], [dur, wx + ww - 70, wy + 258]];
  clicks = [0.85, 2.05, 2.95, 5.6, 6.35, 7.1, 7.85, 8.9];
  const [mx, my] = cursorAt(keys, t), last = clicks.filter((c) => c <= t).pop();
  drawCursor(ctx, mx, my, last != null ? (t - last) / 0.4 : 0);
  // 右边：工具调用记录
  const lx = WIN.x + WIN.w + 12, lw = W - lx - 16;
  ctx.fillStyle = 'rgba(232,238,242,0.06)';
  ctx.fillRect(lx, wy, lw, wh);
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '工具调用', 'TOOL CALLS'), lx + 10, wy + 20);
  const log = [[0.2, 'open_page'], [0.9, 'type ×2'], [3, 'click'], [3.5, 'read_page'], [5, 'detect ×4'], [5.6, 'fill ×4'], [8.9, 'submit']];
  ctx.font = `600 12px ${MONO}`;
  log.forEach(([ts, name], i) => {
    if (t < ts) return;
    const done = t > ts + 0.6 || (i < log.length - 1 && t > log[i + 1][0]);
    ctx.fillStyle = done ? GREEN : col;
    ctx.fillText(done ? '✓' : '›', lx + 10, wy + 46 + i * 22);
    ctx.fillStyle = TEXT;
    ctx.fillText(name, lx + 26, wy + 46 + i * 22);
  });
}

// ---------- 清闲（Libernovo）那盘：真机实拍前后的讲解 ----------
//   embodied-scene   场景：两条机械臂、一张智能桌、一把智能椅，都由一个小模型指挥；上下文短、工具多，容易调错
//   agent-pipeline   Agent–Tools 流水线：先问有哪些设备在线，再拆解 → 编排工具调用 → 真机执行 → 按反馈迭代
//   failure-loop     采集 → 失败归因 → 训练样本 → SFT·DPO·RL 的闭环，计数到 6,804 条
// 设备画成线稿；工具名、失败原因都是示意（不是公司系统里的真实名字）
const LINE = '#c9d6e0';
function armDevice(ctx, x, y, s, ang, accent) { // 一条托着屏幕的机械臂：底座、两节臂、一块方格屏
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.fillStyle = '#2a3a4a';
  ctx.fillRect(-14, -8, 28, 8);
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-6, -46); ctx.lineTo(18, -70); ctx.stroke();
  ctx.translate(18, -70);
  ctx.rotate(ang);
  ctx.fillStyle = '#f1f4f6';
  ctx.fillRect(-4, -24, 48, 34);
  ctx.fillStyle = '#1b2530';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) ctx.fillRect(-1 + i * 9, -21 + j * 10, 8, 9);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-4, -24, 48, 34);
  ctx.restore();
}
function deskDevice(ctx, x, y, w, lift) { // 升降桌：桌面 + 两条腿
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 10, y); ctx.lineTo(x - w / 2 + 10, y - 40 - lift);
  ctx.moveTo(x + w / 2 - 10, y); ctx.lineTo(x + w / 2 - 10, y - 40 - lift);
  ctx.stroke();
  ctx.fillStyle = '#d9cbb2';
  ctx.fillRect(x - w / 2, y - 48 - lift, w, 8);
}
function chairDevice(ctx, x, y, s, recline) { // 智能椅：座面、可以放倒的靠背、头枕、扶手
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
  ctx.fillStyle = '#3a4652';
  ctx.fillRect(-24, -34, 48, 9);
  ctx.save();
  ctx.translate(20, -34);
  ctx.rotate(-0.12 + recline);
  ctx.fillRect(-6, -52, 11, 52);
  ctx.fillStyle = '#e07b39';
  ctx.fillRect(-7, -64, 13, 11);
  ctx.restore();
  ctx.fillStyle = '#e8edf0';
  ctx.fillRect(-26, -48, 30, 6);
  ctx.restore();
}
function bubble(ctx, x, y, w, text, { right = false, color = '#2b8aa6', ink = '#fff' } = {}) {
  ctx.font = `700 14px ${FONT}`;
  const tw = Math.min(w, ctx.measureText(text).width + 24), X = right ? x - tw : x;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(X, y, tw, 30, 10);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText(text, X + 12, y + 20);
}
const DEVICES = [{ x: 104, zh: '双机械臂', en: 'Robotic arms' }, { x: 256, zh: '智能桌', en: 'Smart desk' }, { x: 408, zh: '智能椅', en: 'Smart chair' }];
function devicesRow(ctx, t, tape, lang, y = 318, reveal = 1) {
  const col = tape.color || '#d9576b';
  ctx.globalAlpha = reveal;
  armDevice(ctx, DEVICES[0].x - 42, y, 0.9, -0.05 + Math.sin(t * 0.9) * 0.08, col);
  armDevice(ctx, DEVICES[0].x + 10, y, 0.9, 0.12 + Math.sin(t * 0.7 + 1) * 0.1, col);
  deskDevice(ctx, DEVICES[1].x, y, 100, 6 + Math.sin(t * 0.6) * 4);
  chairDevice(ctx, DEVICES[2].x, y, 1, 0.18 + Math.sin(t * 0.5) * 0.1);
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = TEXT;
  DEVICES.forEach((d) => ctx.fillText(L(lang, d.zh, d.en), d.x, y + 24));
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}
function embodiedScene(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  heading(ctx, L(lang, '场景', 'The setup'));
  const col = tape.color || '#d9576b', cx = 256, cy = 96;
  // 三台设备
  devicesRow(ctx, t, tape, lang, 318, clamp01(t / 1.2));
  // 一个小模型
  const chip = clamp01((t - 1.4) / 0.6);
  ctx.globalAlpha = chip;
  ctx.fillStyle = '#1d3346';
  ctx.beginPath();
  ctx.roundRect(cx - 62, cy - 24, 124, 48, 10);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = TEXT;
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(L(lang, '小模型', 'Small model'), cx, cy + 6);
  ctx.textAlign = 'left';
  // 上下文：一下子就满了
  const fill = clamp01((t - 2.6) / 1.4), full = fill >= 1;
  ctx.fillStyle = 'rgba(232,238,242,0.15)';
  ctx.fillRect(cx - 62, cy + 32, 124, 7);
  ctx.fillStyle = full && Math.floor(t * 4) % 2 ? CORAL : full ? '#ff9b7f' : CYAN;
  ctx.fillRect(cx - 62, cy + 32, 124 * fill, 7);
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = full ? CORAL : MUTED;
  ctx.textAlign = 'center';
  ctx.fillText(full ? L(lang, '上下文有限', 'short context') : L(lang, '上下文', 'context'), cx, cy + 56);
  ctx.textAlign = 'left';
  // 工具越堆越多
  const tools = Math.floor(clamp01((t - 3.6) / 1.6) * 12);
  for (let i = 0; i < tools; i++) {
    ctx.fillStyle = i % 3 === 0 ? col : i % 3 === 1 ? CYAN : GREEN;
    ctx.globalAlpha = 0.85 * chip;
    ctx.fillRect(cx + 82 + (i % 4) * 26, cy - 26 + Math.floor(i / 4) * 18, 22, 13);
  }
  ctx.globalAlpha = chip;
  if (tools > 0) { ctx.fillStyle = MUTED; ctx.font = `600 12px ${FONT}`; ctx.fillText(L(lang, '工具一多', 'many tools'), cx + 82, cy + 46); }
  // 模型连到每台设备
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(201,214,224,0.45)';
  DEVICES.forEach((d, i) => {
    const k = clamp01((t - 1.8 - i * 0.2) / 0.6);
    ctx.beginPath();
    ctx.moveTo(cx, cy + 62);
    ctx.lineTo(lerp(cx, d.x, k), lerp(cy + 62, 218, k));
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // 一次调错：本来要给椅子的指令，落到了桌子上
  const miss = (t - 5.6) / 1.1;
  if (miss > 0) {
    const k = ease(Math.min(1, miss)), x = lerp(cx, DEVICES[1].x, k), y = lerp(cy + 62, 218, k);
    dot(ctx, x, y, 6, CORAL);
    if (miss >= 1) {
      const a = clamp01((miss - 1) * 3);
      ctx.globalAlpha = a;
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 10, y - 10); ctx.lineTo(x + 10, y + 10); ctx.moveTo(x + 10, y - 10); ctx.lineTo(x - 10, y + 10); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.font = `800 13px ${FONT}`;
      ctx.fillStyle = CORAL;
      ctx.fillText(L(lang, '调错了设备', 'wrong device'), x + 16, y + 5);
      ctx.globalAlpha = 1;
    }
  }
}
function agentPipeline(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  const col = tape.color || '#d9576b';
  // 对话：先问有哪些设备在线
  bubble(ctx, W - 24, 20, 330, typed(L(lang, '现在有哪些设备在线？', 'Which devices are online?'), 0.3, 1.3, t), { right: true });
  if (t > 1.6) bubble(ctx, 24, 58, 380, typed(L(lang, '在线：智能桌 · 双机械臂 · 智能椅', 'Online: smart desk · robotic arms · smart chair'), 1.7, 3, t), { color: '#e8edf0', ink: '#1d2733' });
  // 流水线四格
  const steps = [[L(lang, '任务拆解', 'Decompose')], [L(lang, '工具编排', 'Orchestrate')], [L(lang, '真机执行', 'Execute')], [L(lang, '执行反馈', 'Feedback')]];
  const bx = (k) => 22 + k * 122, by = 128, bw = 100, bh = 48;
  steps.forEach(([name], k) => {
    const on = clamp01((t - 3.3 - k * 0.9) / 0.35), x = bx(k);
    ctx.fillStyle = on > 0 ? `rgba(${k === 3 ? '123,228,149' : '79,209,232'},${0.12 + on * 0.18})` : 'rgba(232,238,242,0.05)';
    ctx.fillRect(x, by, bw, bh);
    ctx.strokeStyle = on > 0 ? (k === 3 ? GREEN : CYAN) : 'rgba(232,238,242,0.25)';
    ctx.lineWidth = on > 0 ? 2 : 1;
    ctx.strokeRect(x + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.lineWidth = 1;
    ctx.fillStyle = on > 0 ? TEXT : MUTED;
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(name, x + bw / 2, by + 30);
    ctx.textAlign = 'left';
    if (k < 3) { ctx.fillStyle = MUTED; ctx.beginPath(); ctx.moveTo(x + bw + 6, by + bh / 2 - 6); ctx.lineTo(x + bw + 16, by + bh / 2); ctx.lineTo(x + bw + 6, by + bh / 2 + 6); ctx.fill(); }
  });
  // 一个小点沿着流水线走
  const run = (t - 3.3) / 0.9;
  if (run > 0 && run < 3.6) { const k = Math.min(3, run); dot(ctx, bx(Math.floor(k)) + bw * (k % 1 || (k >= 3 ? 1 : 0)), by - 8, 4.5, col); }
  // 编排出来的工具调用（示意）
  const calls = ['arm.move(left, pitch=15°)', 'chair.recline(angle=110°)', 'desk.set_height(75cm)'];
  ctx.font = `600 13px ${MONO}`;
  calls.forEach((c, i) => {
    const a = clamp01((t - 4.3 - i * 0.35) / 0.3);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(232,238,242,0.07)';
    ctx.fillRect(bx(1) - 4, 196 + i * 26, 244, 22);
    ctx.fillStyle = i === 0 ? col : i === 1 ? CYAN : GREEN;
    ctx.fillText('›', bx(1) + 4, 212 + i * 26);
    ctx.fillStyle = TEXT;
    ctx.fillText(c, bx(1) + 18, 212 + i * 26);
    if (t > 6.2 + i * 0.25) { ctx.fillStyle = GREEN; ctx.fillText('✓', bx(1) + 222, 212 + i * 26); }
    ctx.globalAlpha = 1;
  });
  // 反馈绕回到最前面
  const back = clamp01((t - 6.9) / 0.9);
  if (back > 0) {
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    const x0 = bx(3) + bw / 2, x1 = bx(0) + bw / 2, yb = 300;
    ctx.moveTo(x0, by + bh);
    ctx.lineTo(x0, lerp(by + bh, yb, Math.min(1, back * 3)));
    if (back > 0.33) ctx.lineTo(lerp(x0, x1, Math.min(1, (back - 0.33) * 2)), yb);
    if (back > 0.83) ctx.lineTo(x1, lerp(yb, by + bh, (back - 0.83) * 6));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = GREEN;
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp01((back - 0.4) * 3);
    ctx.fillText(L(lang, '按执行反馈改流程、改数据', 'iterate on execution feedback'), (bx(0) + bx(3) + bw) / 2, 324);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
function failureLoop(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  heading(ctx, L(lang, '失败也是数据', 'Failures become data'));
  const col = tape.color || '#d9576b', cx = 150, cy = 210, R = 96;
  const nodes = [[L(lang, '真机采集', 'Collect'), -Math.PI / 2], [L(lang, '失败归因', 'Attribute'), 0], [L(lang, '训练样本', 'Build data'), Math.PI / 2], ['SFT · DPO · RL', Math.PI]];
  ctx.strokeStyle = 'rgba(201,214,224,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  const p = ((t * 0.45) % 1) * Math.PI * 2 - Math.PI / 2; // 一个亮点一直绕圈
  dot(ctx, cx + Math.cos(p) * R, cy + Math.sin(p) * R, 6, col);
  nodes.forEach(([name, a], i) => {
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    ctx.fillStyle = '#1d3346';
    ctx.beginPath();
    ctx.roundRect(x - 52, y - 15, 104, 30, 8);
    ctx.fill();
    ctx.strokeStyle = i === 1 ? CORAL : CYAN;
    ctx.stroke();
    ctx.fillStyle = TEXT;
    ctx.font = `800 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(name, x, y + 5);
    ctx.textAlign = 'left';
  });
  // 右边：一条执行轨迹，失败的那一步加上原因，然后整张卡变成一条训练样本
  const kx = 300, ky = 70, card = clamp01((t - 0.6) / 0.5), drop = ease((t - 4.4) / 0.9);
  const steps = [[L(lang, '拆解任务', 'split task'), true], ['arm.move(…)', true], ['chair.recline(…)', false]];
  ctx.globalAlpha = card * (1 - drop * 0.9);
  const y0 = ky + drop * 170, sc = 1 - drop * 0.55;
  ctx.save();
  ctx.translate(kx, y0);
  ctx.scale(sc, sc);
  ctx.fillStyle = 'rgba(241,233,216,0.95)';
  ctx.fillRect(0, 0, 190, 138);
  ctx.fillStyle = '#16202a';
  ctx.font = `800 12px ${FONT}`;
  ctx.fillText(L(lang, '执行轨迹', 'Execution trace'), 12, 20);
  steps.forEach(([s2, ok], i) => {
    if (t < 1 + i * 0.5) return;
    ctx.font = `600 12px ${MONO}`;
    ctx.fillStyle = ok ? '#2f9a5b' : '#c4442b';
    ctx.fillText(ok ? '✓' : '✗', 12, 44 + i * 22);
    ctx.fillStyle = '#16202a';
    ctx.fillText(s2, 30, 44 + i * 22);
  });
  if (t > 2.7) {
    ctx.fillStyle = 'rgba(196,68,43,0.14)';
    ctx.fillRect(8, 104, 174, 24);
    ctx.fillStyle = '#c4442b';
    ctx.font = `800 12px ${FONT}`;
    ctx.fillText(L(lang, '原因：参数超出范围', 'cause: value out of range'), 14, 121);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // 样本堆和计数
  const n = Math.round(6804 * out((t - 2) / (dur - 3)));
  for (let i = 0; i < Math.min(9, Math.floor(n / 700)); i++) { ctx.fillStyle = i % 2 ? '#ddd3bf' : PAPER; ctx.fillRect(kx + 20, 330 - i * 4, 150, 3); }
  ctx.textAlign = 'right';
  ctx.fillStyle = col;
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(n.toLocaleString('en-US'), W - 24, 300);
  ctx.fillStyle = MUTED;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(L(lang, '条训练数据', 'training examples'), W - 24, 318);
  ctx.textAlign = 'left';
}

// ---------- AdapI2V 那盘：图生视频的自适应多智能体迭代优化（论文里的牛仔例子）----------
//   i2v-problem   单次生成（BoN5）的真实结果放在左边，右边是指令里的三个动作：只看到瞄准，擦脸、压帽檐都没有
//   i2v-plan      规划智能体：输入图 + 指令 → 动作事件图 → 自己决定分几段（这里 3 段）→ 生成预算 B = 5
//   i2v-loop      每段：生成 → 28 道是非题验证 → 不过关就改写提示词重来；最后从候选里挑一条（示意）
// media 由 js/tapes/show.js 传进来（节目单里 anim 章节的 media）；素材没加载好时画磁迹灰条
const SEGS = [
  { zh: '瞄准、开枪', en: 'aim & fire', c: '#e07a5f' },
  { zh: '擦脸', en: 'wipe cheek', c: '#e9b949' },
  { zh: '压帽檐', en: 'tip the hat', c: '#7bb88a' },
];
const DIMS = [['实体', 'Entity'], ['动作', 'Action'], ['交互', 'Interaction'], ['状态', 'State'], ['顺序', 'Order'], ['运动', 'Motion'], ['画面', 'Visual']];
function textLines(ctx, str, x, y, maxW, lh, max = 3) {
  const words = /[㐀-鿿]/.test(str) ? [...str] : str.split(' ');
  const sep = /[㐀-鿿]/.test(str) ? '' : ' ';
  let line = '', n = 0;
  for (const w of words) {
    const test = line ? line + sep + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y + n * lh); line = w; if (++n >= max) return; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, y + n * lh);
}
function i2vProblem(ctx, t, dur, { lang, media, contain, tracking }) {
  bg(ctx);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '指令', 'INSTRUCTION'), 16, 24);
  ctx.font = `700 17px ${FONT}`;
  ctx.fillStyle = TEXT;
  ctx.fillText(typed(L(lang, '开枪，擦一擦脸，再压一下帽檐。', 'Fire, wipe the cheek, then tip the hat.'), 0.1, 1.1, t), 16, 48);
  // 左边：单次生成的真实结果
  const vx = 16, vy = 66, vw = 300, vh = 205;
  if (contain(media[0], vx, vy, vw, vh) == null) tracking(vx, vy, vw, vh);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '单次生成 · 五个里挑一个（BoN5）', 'Single pass · best of five (BoN5)'), vx, vy + vh + 18);
  // 右边：三个动作的清单
  const lx = 334;
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '要做的三个动作', 'Three actions asked for'), lx, 84);
  const items = [[L(lang, '瞄准、开枪', 'Aim & fire'), true, 1.6], [L(lang, '擦一擦脸', 'Wipe the cheek'), false, 3.9], [L(lang, '压一下帽檐', 'Tip the hat'), false, 5]];
  items.forEach(([name, ok, at], k) => {
    const y = 116 + k * 40, on = clamp01((t - at) / 0.3);
    ctx.fillStyle = 'rgba(232,238,242,0.06)';
    ctx.fillRect(lx, y - 20, 160, 30);
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = TEXT;
    ctx.fillText(name, lx + 34, y);
    if (on > 0) {
      ctx.globalAlpha = on;
      ctx.font = `900 18px ${FONT}`;
      ctx.fillStyle = ok ? GREEN : CORAL;
      ctx.fillText(ok ? '✓' : '✗', lx + 10, y + 1);
      ctx.globalAlpha = 1;
    }
  });
  const end = clamp01((t - 5.4) / 0.4);
  if (end > 0) {
    ctx.globalAlpha = end;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = CORAL;
    ctx.fillText(L(lang, '后两个动作没有出现', 'the last two never happen'), lx, 262);
    ctx.globalAlpha = 1;
  }
}
function i2vPlan(ctx, t, dur, { tape, lang, media, cover, tracking }) {
  bg(ctx);
  heading(ctx, L(lang, '① 规划：拆成动作，再决定分几段', '① Plan: split into actions, choose the segments'), 16, 28);
  // 输入图和指令
  const ix = 16, iy = 46, iw = 150, ih = 102;
  ctx.globalAlpha = clamp01(t / 0.5);
  if (!cover(media[0], ix, iy, iw, ih)) tracking(ix, iy, iw, ih);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '输入图', 'input image'), ix, iy + ih + 15);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = TEXT;
  textLines(ctx, L(lang, '“开枪，擦一擦脸，再压一下帽檐。”', '“Fire, wipe the cheek, then tip the hat.”'), ix, iy + ih + 33, iw, 16, 3);
  ctx.globalAlpha = 1;
  // 规划智能体
  const ax = 210, ay = 96, ag = clamp01((t - 0.7) / 0.5);
  ctx.globalAlpha = ag;
  ctx.strokeStyle = MUTED;
  ctx.beginPath(); ctx.moveTo(ix + iw + 6, ay); ctx.lineTo(ax - 26, ay); ctx.stroke();
  dot(ctx, ax, ay, 22, '#1d3346', ag);
  ctx.globalAlpha = ag;
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, 22, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = TEXT;
  ctx.textAlign = 'center';
  ctx.fillText(L(lang, '规划', 'Plan'), ax, ay + 4);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '规划智能体', 'planning agent'), ax, ay + 40);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
  // 动作事件图：三个节点依次长出来
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.globalAlpha = clamp01((t - 1.4) / 0.4);
  ctx.fillText(L(lang, '动作事件图', 'action-event graph'), 262, 58);
  ctx.globalAlpha = 1;
  SEGS.forEach((g, k) => {
    const on = clamp01((t - 1.6 - k * 0.5) / 0.35), x = 284 + k * 84, y = 96;
    if (on <= 0) return;
    if (k > 0) { ctx.globalAlpha = on; ctx.strokeStyle = MUTED; ctx.beginPath(); ctx.moveTo(x - 64, y); ctx.lineTo(x - 20, y); ctx.stroke(); ctx.fillStyle = MUTED; ctx.beginPath(); ctx.moveTo(x - 20, y - 4); ctx.lineTo(x - 14, y); ctx.lineTo(x - 20, y + 4); ctx.fill(); }
    dot(ctx, x, y, 14 * on, g.c, 1);
    ctx.globalAlpha = on;
    ctx.font = `800 11px ${FONT}`;
    ctx.fillStyle = '#16202a';
    ctx.textAlign = 'center';
    ctx.fillText('a' + (k + 1), x, y + 4);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = TEXT;
    ctx.fillText(L(lang, g.zh, g.en), x, y + 32);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  });
  // 分段：自己决定分几段
  const plan = clamp01((t - 3.4) / 0.4);
  if (plan > 0) {
    ctx.globalAlpha = plan;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '自己决定分几段：这里 3 段，每段一个动作', 'Picks the segments: 3 here, one action each'), 210, 172);
    ctx.globalAlpha = 1;
    SEGS.forEach((g, k) => {
      const on = clamp01((t - 3.6 - k * 0.3) / 0.3), y = 186 + k * 30;
      if (on <= 0) return;
      ctx.globalAlpha = on;
      ctx.fillStyle = g.c;
      ctx.fillRect(210, y, 38, 22);
      ctx.fillStyle = '#16202a';
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText('S' + (k + 1), 220, y + 15);
      ctx.fillStyle = 'rgba(232,238,242,0.08)';
      ctx.fillRect(252, y, 240 * on, 22);
      ctx.fillStyle = TEXT;
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText(L(lang, g.zh, g.en), 262, y + 15);
      ctx.globalAlpha = 1;
    });
  }
  // 预算：一共最多 5 次生成
  const bud = clamp01((t - 5) / 0.4);
  if (bud > 0) {
    ctx.globalAlpha = bud;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '生成预算 B = 5 次', 'Generation budget B = 5'), 16, 284);
    ['raw', 'S1', 'S2', 'S3', 'R'].forEach((n, k) => {
      ctx.strokeStyle = k === 0 ? CYAN : k === 4 ? CORAL : SEGS[k - 1].c;
      ctx.setLineDash(k === 4 ? [4, 3] : []);
      ctx.strokeRect(16 + k * 52.5, 292, 46, 24);
      ctx.setLineDash([]);
      ctx.fillStyle = TEXT;
      ctx.font = `700 12px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(n, 39 + k * 52.5, 309);
      ctx.textAlign = 'left';
    });
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, 'raw：先整段直出一条备用　R：留给修复', 'raw: a full-length fallback · R: saved for a repair'), 16, 334);
    ctx.globalAlpha = 1;
  }
}
function segThumb(ctx, x, y, w, h, g, state, lang, shimmer) { // 一段的缩略图（画出来的示意，不是真实帧）
  ctx.fillStyle = '#121c24';
  ctx.fillRect(x, y, w, h);
  if (state === 'empty') { ctx.strokeStyle = 'rgba(232,238,242,0.2)'; ctx.setLineDash([4, 4]); ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.setLineDash([]); return; }
  const fail = state === 'fail';
  const grd = ctx.createLinearGradient(x, y, x + w, y + h);
  grd.addColorStop(0, fail ? '#3b3f44' : g.c);
  grd.addColorStop(1, fail ? '#25292d' : '#1d2a33');
  ctx.globalAlpha = state === 'gen' ? 0.35 + 0.35 * Math.abs(Math.sin(shimmer * 6)) : 1;
  ctx.fillStyle = grd;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; // 胶片两边的齿孔
  for (let k = 0; k < 6; k++) { ctx.fillRect(x + 6 + k * (w - 12) / 6, y + 3, 8, 4); ctx.fillRect(x + 6 + k * (w - 12) / 6, y + h - 7, 8, 4); }
  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = fail ? '#c9ced3' : '#16202a';
  ctx.fillText(L(lang, g.zh, g.en), x + 8, y + h / 2 + 4);
  if (state === 'ok' || fail) { ctx.font = `900 16px ${FONT}`; ctx.fillStyle = fail ? CORAL : '#16202a'; ctx.fillText(fail ? '✗' : '✓', x + w - 20, y + h / 2 + 6); }
}
function i2vLoop(ctx, t, dur, { tape, lang }) {
  bg(ctx);
  heading(ctx, L(lang, '② 每一段：生成 → 验证 → 不过关就修复', '② Each segment: generate → verify → repair if it fails'), 16, 28);
  // 时间线：S1 一次过；S2 第一次没擦脸，改写提示词重来；S3 一次过
  const T = { s1: [0.4, 1.6], s2a: [1.8, 3.1], rep: [3.2, 4.3], s2b: [4.4, 5.5], s3: [5.6, 6.7], pick: 6.9 };
  const seg = (k) => { // 第 k 段现在的状态
    if (k === 0) return t < T.s1[0] ? 'empty' : t < T.s1[0] + 0.6 ? 'gen' : 'ok';
    if (k === 1) return t < T.s2a[0] ? 'empty' : t < T.s2a[0] + 0.6 ? 'gen' : t < T.s2b[0] ? 'fail' : t < T.s2b[0] + 0.6 ? 'gen' : 'ok';
    return t < T.s3[0] ? 'empty' : t < T.s3[0] + 0.6 ? 'gen' : 'ok';
  };
  const tw = 148, th = 66, ty = 44;
  SEGS.forEach((g, k) => {
    const x = 16 + k * (tw + 12);
    segThumb(ctx, x, ty, tw, th, g, seg(k), lang, t);
    ctx.font = `700 11px ${MONO}`;
    ctx.fillStyle = MUTED;
    ctx.fillText('S' + (k + 1), x, ty + th + 14);
    if (k > 0 && seg(k) !== 'empty') { ctx.fillStyle = MUTED; ctx.font = `600 10px ${FONT}`; ctx.fillText(L(lang, '← 接着上一段最后一帧', '← from last frame'), x + 22, ty + th + 14); }
  });
  // 验证：28 道是非题，按 7 个维度
  const cur = t < T.s2a[0] ? [0, T.s1[0]] : t < T.s2b[0] ? [1, T.s2a[0]] : t < T.s3[0] ? [1, T.s2b[0]] : [2, T.s3[0]];
  const firstTry = t >= T.s2a[0] && t < T.s2b[0];
  const vx = 16, vy = 146;
  ctx.fillStyle = 'rgba(232,238,242,0.05)';
  ctx.fillRect(vx, vy - 18, 300, 150);
  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = TEXT;
  ctx.fillText(L(lang, `验证 S${cur[0] + 1}：28 道是非题（VLM）`, `Verify S${cur[0] + 1}: 28 yes/no questions (VLM)`), vx + 10, vy);
  DIMS.forEach(([zh, en], k) => {
    const y = vy + 18 + k * 17, fill = clamp01((t - cur[1] - 0.6 - k * 0.07) / 0.3);
    const bad = firstTry && (k === 1 || k === 4); // 第一次：动作、顺序两项没过
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, zh, en), vx + 10, y);
    ctx.fillStyle = 'rgba(232,238,242,0.1)';
    ctx.fillRect(vx + 92, y - 9, 150, 8);
    ctx.fillStyle = bad ? CORAL : GREEN;
    ctx.fillRect(vx + 92, y - 9, 150 * fill * (bad ? 0.3 : 1), 8);
    for (let q = 0; q < 4; q++) dot(ctx, vx + 256 + q * 11, y - 5, 3.5, fill >= 1 ? (bad && q > 0 ? CORAL : GREEN) : 'rgba(232,238,242,0.2)');
  });
  const verdictAt = cur[1] + 1.4;
  if (t > verdictAt && t < cur[1] + 2.2 + (firstTry ? 1.2 : 0)) {
    ctx.font = `900 14px ${FONT}`;
    ctx.fillStyle = firstTry ? CORAL : GREEN;
    ctx.fillText(firstTry ? L(lang, '✗ 没擦脸，不过关', '✗ no wipe — fail') : L(lang, '✓ 通过', '✓ pass'), vx + 10, vy + 140);
  }
  // 修复：改写这一段的提示词
  const rx = 330, ry = 146, rep = clamp01((t - T.rep[0]) / 0.3);
  ctx.fillStyle = 'rgba(232,238,242,0.05)';
  ctx.fillRect(rx, ry - 18, 166, 150);
  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = rep > 0 ? CORAL : MUTED;
  ctx.fillText(L(lang, '修复智能体', 'Repair agent'), rx + 10, ry);
  if (rep > 0) {
    ctx.globalAlpha = rep;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '改写 S2 的提示词：', 'Rewrite the S2 prompt:'), rx + 10, ry + 22);
    ctx.fillStyle = 'rgba(232,238,242,0.45)';
    ctx.font = `600 12px ${FONT}`;
    const old = L(lang, '擦脸', 'wipe cheek');
    ctx.fillText(old, rx + 10, ry + 44);
    ctx.fillRect(rx + 10, ry + 40, ctx.measureText(old).width, 1.5);
    ctx.fillStyle = TEXT;
    ctx.font = `700 12px ${FONT}`;
    textLines(ctx, typed(L(lang, '从外套里拿出手帕，擦掉脸颊上的灰', 'take a handkerchief from the coat and wipe dust off the cheek'), T.rep[0] + 0.3, T.rep[1], t), rx + 10, ry + 66, 146, 16, 3);
    if (t > T.s2b[0]) { ctx.fillStyle = GREEN; ctx.font = `800 12px ${FONT}`; ctx.fillText(L(lang, '→ 重新生成 S2', '→ regenerate S2'), rx + 10, ry + 124); }
    ctx.globalAlpha = 1;
  }
  // 预算：用了几次
  const used = [T.s1[0], T.s2a[0], T.s2b[0], T.s3[0]].filter((x) => t >= x).length + 1; // + 1：一开始整段直出的 raw
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, `生成 ${used} / 5 次`, `${used} / 5 generations`), 16, 312);
  for (let k = 0; k < 5; k++) { ctx.fillStyle = k < used ? CYAN : 'rgba(232,238,242,0.15)'; ctx.fillRect(130 + k * 22, 303, 18, 10); }
  // 最后：从候选里挑一条，三段连起来
  const pick = clamp01((t - T.pick) / 0.5);
  if (pick > 0) {
    ctx.globalAlpha = pick;
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = tape.color || GREEN;
    ctx.fillText(L(lang, '③ 从候选里挑最好的一条 → S1 · S2 · S3 按顺序做完', '③ Pick the best candidate → S1 · S2 · S3, in order'), 16, 340);
    ctx.globalAlpha = 1;
  }
}

// ---------- GS-UVCE 那盘：水下视觉增强与三维重建（ICRA 2026）----------
//   uw-degrade       一张清楚的珊瑚图，一层层叠上水的影响：红光被吃掉、蒙一层雾、越远越暗，最后是成像公式（示意）
//   uw-consistency   论文 Fig. 1：先增强再重建，两个视角颜色对不上；GS-UVCE 两个视角一致
//   uw-method        方法：多视角输入 → 3D 高斯 → Medium-MLP（水）/ Light-MLP（光）→ 深度约束 → 去掉水的画面和深度；标出我参与的部分
function chip(ctx, text, x, y, { fg = '#16202a', bgc = '#f1e9d8', right = false, size = 12 } = {}) { // 圆角小标签，返回宽度
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(text).width + 14, X = right ? x - w : x;
  ctx.fillStyle = bgc;
  ctx.beginPath();
  ctx.roundRect(X, y, w, size + 9, 5);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, X + 7, y + size + 3);
  return w;
}
function uwDegrade(ctx, t, dur, { tape, lang, media, cover, tracking }) {
  bg(ctx);
  heading(ctx, L(lang, '水对画面做了什么', 'What water does to a picture'), 16, 28);
  const x = 16, y = 44, w = 316, h = 186;
  if (!cover(media[0], x, y, w, h)) { tracking(x, y, w, h); return; }
  const a = clamp01((t - 1) / 1.4), b = clamp01((t - 2.6) / 1.4), c = clamp01((t - 4.2) / 1.4);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (a > 0) { // 吸收：红光最先没了，整体偏蓝绿
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(${Math.round(255 - 185 * a)},${Math.round(255 - 95 * a)},${Math.round(255 - 85 * a)},1)`;
    ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (b > 0) { // 散射：蒙一层水的颜色，远处（上面）更厚
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(38,96,104,${0.75 * b})`);
    g.addColorStop(1, `rgba(38,96,104,${0.3 * b})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  if (c > 0) { // 越远越暗
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(2,10,14,${0.7 * c})`);
    g.addColorStop(1, `rgba(2,10,14,${0.15 * c})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  chip(ctx, a > 0 ? L(lang, '水下拍到的', 'what the camera gets') : L(lang, '没有水的时候', 'without the water'), x + 8, y + 8);
  // 右边：三件事一件件亮起来
  const items = [[L(lang, '吸收', 'Absorption'), L(lang, '红光最先没了', 'red fades first'), 1], [L(lang, '散射', 'Scattering'), L(lang, '蒙上一层雾', 'a haze builds up'), 2.6], [L(lang, '距离', 'Distance'), L(lang, '越远越暗、越糊', 'far things go dark'), 4.2]];
  items.forEach(([name, note, at], k) => {
    const on = clamp01((t - at) / 0.4), yy = 66 + k * 54;
    if (on <= 0) return;
    ctx.globalAlpha = on;
    ctx.font = `800 15px ${FONT}`;
    ctx.fillStyle = [CORAL, CYAN, '#9aa7b1'][k];
    ctx.fillText(name, 346, yy);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = TEXT;
    ctx.fillText(note, 346, yy + 20);
    ctx.globalAlpha = 1;
  });
  // 成像公式
  const f = clamp01((t - 5.6) / 0.5);
  if (f > 0) {
    ctx.globalAlpha = f;
    ctx.font = `700 16px ${MONO}`;
    ctx.fillStyle = TEXT;
    ctx.fillText('I = J·e^(−σ·D) + B·(1 − e^(−σ·D))', 16, 268);
    ctx.font = `600 12px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '看到的 = 原本的 × 衰减 + 水的颜色 × 散射', 'what you see = the scene × attenuation + water color × backscatter'), 16, 290);
    ctx.globalAlpha = 1;
  }
}
function uwConsistency(ctx, t, dur, { tape, lang, media, cover, tracking }) {
  bg(ctx);
  heading(ctx, L(lang, '同一块石头，两个视角', 'One rock, two viewpoints'), 16, 28);
  const col = tape.color || CYAN, w = 236, h = 133;
  const rows = [
    { y: 42, at: 0.3, name: L(lang, '先增强、再重建（SS-UIE + 3DGS）', 'Enhance first, then reconstruct (SS-UIE + 3DGS)'), ok: false, v: L(lang, '✗ 两个视角颜色不一样', '✗ the views disagree'), vAt: 2 },
    { y: 208, at: 2.8, name: 'GS-UVCE', ok: true, v: L(lang, '✓ 两个视角一致', '✓ the views agree'), vAt: 4.2 },
  ];
  rows.forEach((r, ri) => {
    const on = clamp01((t - r.at) / 0.5);
    if (on <= 0) return;
    ctx.globalAlpha = on;
    [16, 260].forEach((x, k) => {
      if (!cover(media[ri * 2 + k], x, r.y, w, h)) tracking(x, r.y, w, h);
      chip(ctx, L(lang, `视角 ${k + 1}`, `View ${k + 1}`), x + 6, r.y + h - 27, { size: 11 });
    });
    if (r.ok) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(15, r.y - 1, 482, h + 2); ctx.lineWidth = 1; }
    chip(ctx, r.name, 22, r.y + 6, { bgc: r.ok ? col : 'rgba(10,14,18,0.8)', fg: r.ok ? '#08121a' : TEXT, size: 12 });
    ctx.globalAlpha = 1;
    const v = clamp01((t - r.vAt) / 0.35);
    if (v > 0) { ctx.globalAlpha = v; chip(ctx, r.v, 490, r.y + 6, { right: true, bgc: r.ok ? GREEN : CORAL, size: 12 }); ctx.globalAlpha = 1; }
  });
}
function uwMethod(ctx, t, dur, { tape, lang, media, cover, tracking }) {
  bg(ctx);
  heading(ctx, L(lang, 'GS-UVCE：增强和重建一起做', 'GS-UVCE: enhance and reconstruct together'), 16, 28);
  const col = tape.color || CYAN;
  const box = (x, y, w, h, on, stroke) => { ctx.globalAlpha = on; ctx.fillStyle = '#16293a'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1; };
  const arrow = (x0, y0, x1, y1, on) => { if (on <= 0) return; ctx.globalAlpha = on; ctx.strokeStyle = MUTED; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, on), lerp(y0, y1, on)); ctx.stroke(); ctx.globalAlpha = 1; };
  // 多视角输入：叠三张
  const inOn = clamp01(t / 0.6);
  ctx.globalAlpha = inOn;
  for (let k = 2; k >= 0; k--) { if (!cover(media[0], 16 + k * 6, 54 + k * 6, 92, 58)) tracking(16 + k * 6, 54 + k * 6, 92, 58); ctx.strokeStyle = '#0c1822'; ctx.strokeRect(16 + k * 6, 54 + k * 6, 92, 58); }
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(L(lang, '多视角输入', 'multi-view input'), 16, 140);
  ctx.globalAlpha = 1;
  // 3D 高斯：一团椭圆
  const gOn = clamp01((t - 0.8) / 0.6);
  arrow(124, 86, 146, 86, gOn);
  if (gOn > 0) {
    const r = rng(5);
    for (let k = 0; k < 18; k++) {
      ctx.globalAlpha = gOn * 0.8;
      ctx.fillStyle = [CYAN, CORAL, GREEN, '#e9b949'][k % 4];
      ctx.beginPath();
      ctx.ellipse(152 + r() * 60, 62 + r() * 48, 5 + r() * 7, 3 + r() * 4, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = gOn;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '3D 高斯', '3D Gaussians'), 156, 140);
    ctx.globalAlpha = 1;
  }
  // 两个小网络
  const mOn = clamp01((t - 1.8) / 0.5), lOn = clamp01((t - 3) / 0.5);
  arrow(220, 76, 240, 64, mOn);
  arrow(220, 96, 240, 120, lOn);
  if (mOn > 0) {
    box(240, 42, 172, 48, mOn, CYAN);
    ctx.font = `800 13px ${FONT}`; ctx.fillStyle = TEXT; ctx.fillText(L(lang, 'Medium-MLP · 水', 'Medium-MLP · water'), 250, 61);
    ctx.font = `600 11px ${FONT}`; ctx.fillStyle = MUTED; ctx.fillText(L(lang, '衰减 · 后向散射 · 水色', 'attenuation · backscatter'), 250, 80);
    ctx.globalAlpha = 1;
  }
  if (lOn > 0) {
    box(240, 100, 172, 48, lOn, '#e9b949');
    ctx.font = `800 13px ${FONT}`; ctx.fillStyle = TEXT; ctx.fillText(L(lang, 'Light-MLP · 光', 'Light-MLP · light'), 250, 119);
    ctx.font = `600 11px ${FONT}`; ctx.fillStyle = MUTED; ctx.fillText(L(lang, '按视角修正 · 动态 Gamma', 'per-view light · Gamma'), 250, 138);
    ctx.globalAlpha = 1;
  }
  // 深度约束
  const dOn = clamp01((t - 4.2) / 0.5);
  if (dOn > 0) {
    box(146, 166, 266, 34, dOn, '#c77dff');
    const g = ctx.createLinearGradient(156, 0, 216, 0);
    ['#0d0887', '#7e03a8', '#cc4778', '#f89540', '#f0f921'].forEach((c2, k) => g.addColorStop(k / 4, c2));
    ctx.fillStyle = g;
    ctx.fillRect(156, 175, 60, 16);
    ctx.font = `700 12px ${FONT}`; ctx.fillStyle = TEXT; ctx.fillText(L(lang, '深度约束：Depth Anything', 'depth guide: Depth Anything'), 224, 188);
    ctx.globalAlpha = 1;
  }
  // 损失
  const sOn = clamp01((t - 5) / 0.5);
  if (sOn > 0) {
    box(146, 210, 266, 30, sOn, '#e9b949');
    ctx.font = `700 12px ${FONT}`; ctx.fillStyle = TEXT; ctx.fillText(L(lang, '损失：曝光 · 后向散射 · 深度', 'losses: exposure · backscatter · depth'), 156, 230);
    ctx.globalAlpha = 1;
  }
  // 输出：去掉水的画面 + 深度
  const oOn = clamp01((t - 5.8) / 0.6);
  arrow(414, 96, 426, 96, oOn);
  if (oOn > 0) {
    ctx.globalAlpha = oOn;
    if (!cover(media[1], 426, 50, 74, 50)) tracking(426, 50, 74, 50);
    const g = ctx.createLinearGradient(0, 118, 0, 160);
    ['#f0f921', '#f89540', '#cc4778', '#7e03a8', '#0d0887'].forEach((c2, k) => g.addColorStop(k / 4, c2));
    ctx.fillStyle = g;
    ctx.fillRect(426, 118, 74, 42);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = MUTED;
    ctx.fillText(L(lang, '去掉水', 'no water'), 426, 112);
    ctx.fillText(L(lang, '深度', 'depth'), 426, 174);
    ctx.globalAlpha = 1;
  }
  // 我参与的：Light-MLP 和几项损失
  const me = clamp01((t - 6.4) / 0.4);
  if (me > 0) {
    ctx.globalAlpha = me;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(236, 96, 180, 56);
    ctx.strokeRect(142, 206, 274, 38);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    chip(ctx, L(lang, '★ 我参与', '★ my part'), 422, 214, { bgc: col, fg: '#08121a', size: 11 });
    ctx.globalAlpha = 1;
  }
  // 底下三个特点
  const bOn = clamp01((t - 7) / 0.5);
  if (bOn > 0) {
    ctx.globalAlpha = bOn;
    let x = 16;
    for (const s2 of [L(lang, '端到端', 'end-to-end'), L(lang, '无监督：不要水下真值', 'unsupervised: no underwater ground truth'), L(lang, '实时渲染', 'real-time')]) x += chip(ctx, s2, x, 262, { bgc: 'rgba(232,238,242,0.12)', fg: TEXT, size: 12 }) + 8;
    ctx.globalAlpha = 1;
  }
}

export default {
  'rag-docs': ragDocs, 'rag-embed': ragEmbed, 'rag-retrieve': ragRetrieve, 'sop-form': sopForm, 'rag-cover': ragCover,
  'embodied-scene': embodiedScene, 'agent-pipeline': agentPipeline, 'failure-loop': failureLoop,
  'i2v-problem': i2vProblem, 'i2v-plan': i2vPlan, 'i2v-loop': i2vLoop,
  'uw-degrade': uwDegrade, 'uw-consistency': uwConsistency, 'uw-method': uwMethod,
};
