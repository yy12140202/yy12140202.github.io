/* 手势控制：握拳 = 聚成圣诞树 / 张开手掌 = 散开 / 左右移动 = 转视角
   不显示摄像头画面，只上报状态文字。 */
import { FilesetResolver, HandLandmarker } from './vendor/vision_bundle.mjs';

const state = { on: false, lm: null, video: null, raf: 0, lastX: null, hold: null, holdAt: 0 };

const TIP = '握拳合树 · 张手散开 · 左右移动转视角';

function setTip(text, tone = '') {
  const el = document.getElementById('gest-tip');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'gest-tip ' + tone;
}

/* 手指是否伸直：按手掌大小归一化，远近/角度都不影响 */
function fingersUp(lm) {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const palm = d(lm[0], lm[9]) || 0.0001;          // 手腕 → 中指根，作为尺度
  const pairs = [[8, 6], [12, 10], [16, 14], [20, 18]];
  let n = 0;
  for (const [tip, pip] of pairs) {
    const ext = (d(lm[tip], lm[0]) - d(lm[pip], lm[0])) / palm;
    if (ext > 0.28) n++;
  }
  const thumbExt = (d(lm[4], lm[0]) - d(lm[2], lm[0])) / palm;
  if (thumbExt > 0.34) n++;
  return n;
}

function palmCenter(lm) {
  const ids = [0, 5, 9, 13, 17];
  let x = 0, y = 0;
  for (const i of ids) { x += lm[i].x; y += lm[i].y; }
  return { x: x / ids.length, y: y / ids.length };
}

function loop() {
  if (!state.on || !state.lm || !state.video) return;
  const v = state.video;
  if (v.readyState >= 2) {
    const t = performance.now();
    const res = state.lm.detectForVideo(v, t);
    const lm = res && res.landmarks && res.landmarks[0];
    if (lm) {
      const up = fingersUp(lm);
      const c = palmCenter(lm);

      // 转视角：手掌左右移动
      if (state.lastX != null) {
        const dx = c.x - state.lastX;
        if (Math.abs(dx) > 0.004 && window.__nebRotate) window.__nebRotate(-dx * 5.2);
      }
      state.lastX = c.x;

      // 手势判定（连续 5 帧一致才触发，防抖）
      const want = up <= 2 ? 'fist' : up >= 3 ? 'palm' : null;
      if (want && want !== state.hold) { state.hold = want; state.holdAt = t; }
      if (want && want === state.hold && t - state.holdAt > 350) {
        const btn = document.getElementById('btn-tree');
        if (btn) {
          const isTree = btn.textContent.includes('散开');   // 已经在树形态
          if (want === 'fist' && !isTree) btn.click();
          if (want === 'palm' && isTree) btn.click();
        }
        setTip(`● 手势已开启 · ${want === 'fist' ? '握拳合树' : '张手散开'}`, 'on');
        state.hold = null;
      } else {
        setTip('● 手势已开启 · 识别到 ' + up + ' 根手指 · ' + TIP, 'on');
      }
    } else {
      setTip('● 手势已开启 · 把手掌放进画面里', 'on');
    }
  }
  state.raf = requestAnimationFrame(loop);
}

export async function startGesture() {
  if (state.on) return true;
  setTip('正在载入手势模型…', 'wait');
  try {
    const fileset = await FilesetResolver.forVisionTasks('./vendor/wasm');
    state.lm = await HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: './vendor/hand_landmarker.task', delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5
    });
    state.video = document.createElement('video');
    state.video.playsInline = true;
    state.video.muted = true;
    state.video.style.cssText = 'position:fixed;left:-2px;top:-2px;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(state.video);
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    state.video.srcObject = stream;
    await state.video.play();
    state.on = true;
    state.lastX = null;
    setTip('● 手势已开启 · ' + TIP, 'on');
    loop();
    return true;
  } catch (err) {
    console.warn('gesture failed', err);
    await stopGesture();
    setTip('手势不可用（没给摄像头权限或浏览器不支持），用手指操作也一样', 'warn');
    return false;
  }
}

export async function stopGesture() {
  state.on = false;
  if (state.raf) cancelAnimationFrame(state.raf);
  state.raf = 0;
  if (state.video) {
    const s = state.video.srcObject;
    if (s) s.getTracks().forEach((t) => t.stop());
    state.video.remove();
    state.video = null;
  }
  state.lastX = null;
  if (state.lm) { try { state.lm.close(); } catch (e) {} state.lm = null; }
  setTip('');
}

export function isRunning() { return state.on; }
