// 편집기에서 올린 영상 · 움직이는 GIF 를 작은 mp4 로 바꿔 Firestore images 에 나눠 저장합니다 (보여 주는 쪽은 media.js)
// 저장소를 따로 두지 않는 이유: Firebase Storage 는 유료(Blaze) 요금제에서만 열립니다.
import * as MB from 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
import { db, collection, doc, addDoc, setDoc, deleteDoc, serverTimestamp } from './firebase.js';

const MAX_OUT = 8 * 1024 * 1024;     // 줄인 뒤 한도
const MAX_IN = 500 * 1024 * 1024;    // 고른 파일 한도
const MAX_SEC = 60;
const KEEP_AS_IS = 3 * 1024 * 1024;  // 이보다 작고 어디서나 열리는 mp4 는 다시 만들지 않음
const GIF_INLINE = 660 * 1024;       // 이보다 작은 GIF 는 원본 그대로 그림처럼 저장
const PART = 660 * 1024;             // base64 로 늘어나도 규칙의 1,000,000자 안쪽
const NO_ENCODER = '이 브라우저에서는 영상을 줄일 수 없습니다. PC의 크롬이나 엣지에서 올려 주세요';

const isGif = (f) => f.type === 'image/gif';

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
function fit(w, h, long) { const s = Math.min(1, long / Math.max(w, h)); return { w: even(w * s), h: even(h * s) }; }

async function pickCodec(size) {
  const codec = globalThis.VideoEncoder && await MB.getFirstEncodableVideoCodec(['avc', 'vp9'], { width: size.w, height: size.h });
  if (!codec) throw new Error(NO_ENCODER);
  return codec;
}
const newOutput = () => new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new MB.BufferTarget() });
const outBlob = (o) => new Blob([o.target.buffer], { type: 'video/mp4' });

function toDataUrl(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
}

function posterFrom(source, w, h) {
  const s = fit(w, h, 800);
  const c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  c.getContext('2d').drawImage(source, 0, 0, s.w, s.h);
  const webp = c.toDataURL('image/webp', 0.75);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.75);
}

async function shrinkVideo(file, onProgress) {
  const open = () => new MB.Input({ source: new MB.BlobSource(file), formats: [MB.MP4, MB.QTFF, MB.WEBM] });
  let input = open();
  const track = await input.getPrimaryVideoTrack().catch(() => null);
  if (!track) throw new Error('열 수 없는 영상입니다. mp4 파일로 올려 주세요');
  const audio = await input.getPrimaryAudioTrack();
  const dur = await input.computeDuration();
  if (dur > MAX_SEC + 0.5) throw new Error(`영상은 ${MAX_SEC}초까지 올릴 수 있습니다 (이 영상은 ${Math.round(dur)}초)`);
  const iw = await track.getDisplayWidth(), ih = await track.getDisplayHeight();
  const [vc, ac] = [await track.getCodec(), audio ? await audio.getCodec() : null];
  let blob = null, size = { w: iw, h: ih }, muted = false;
  if (file.size <= KEEP_AS_IS && file.type === 'video/mp4' && vc === 'avc' && (!audio || ac === 'aac')) {
    blob = file;
  } else {
    // 용량이 한도 안에 들어올 때까지 화질을 낮춰 최대 3번
    let long = 1280, rate = Math.min(1_800_000, (file.size * 8) / Math.max(dur, 0.5), (MAX_OUT * 8 * 0.85) / Math.max(dur, 1) - 130_000);
    for (let i = 0; i < 3 && !blob; i++) {
      size = fit(iw, ih, long);
      const codec = await pickCodec(size);
      const output = newOutput();
      const fps = (await track.computePacketStats(100)).averagePacketRate;
      const conv = await MB.Conversion.init({
        input, output, tracks: 'primary',
        video: { width: size.w, height: size.h, fit: 'fill', codec, quality: new MB.Quality({ bitrate: Math.round(rate) }), ...(fps > 31 ? { frameRate: 30 } : {}) },
        audio: { codec: ac === 'aac' ? 'aac' : undefined },
        showWarnings: false,
      });
      if (!conv.isValid || !conv.utilizedTracks.some((t) => t.type === 'video')) throw new Error(NO_ENCODER);
      muted = !!audio && !conv.utilizedTracks.some((t) => t.type === 'audio');
      conv.onProgress = (p) => onProgress?.(`영상 줄이는 중 ${Math.round(p * 100)}%`);
      await conv.execute();
      const b = outBlob(output);
      if (b.size <= MAX_OUT) blob = b;
      else { rate *= (MAX_OUT / b.size) * 0.8; long = 960; input = open(); }
    }
    if (!blob) throw new Error('영상을 충분히 줄이지 못했습니다. 더 짧게 잘라 주세요');
  }
  const out = new MB.Input({ source: new MB.BlobSource(blob), formats: [MB.MP4] });
  const sink = new MB.CanvasSink(await out.getPrimaryVideoTrack());
  const start = await (await out.getPrimaryVideoTrack()).getFirstTimestamp();
  const frame = await sink.getCanvas(start + Math.min(1, dur * 0.1));
  if (!frame) throw new Error('영상 화면을 읽지 못했습니다');
  return { blob, poster: posterFrom(frame.canvas, size.w, size.h), w: size.w, h: size.h, dur, loop: false, muted };
}

// 움직이지 않는 GIF 면 null (편집기가 보통 그림처럼 처리)
async function shrinkGif(file, onProgress) {
  const small = file.size <= GIF_INLINE;
  const dec = globalThis.ImageDecoder ? new ImageDecoder({ data: await file.arrayBuffer(), type: 'image/gif' }) : null;
  if (dec) { await dec.tracks.ready; await dec.completed; }
  if (dec && dec.tracks.selectedTrack.frameCount < 2) return null;
  if (small) {
    const bmp = await createImageBitmap(file);
    return { dataUrl: await toDataUrl(file), w: bmp.width, h: bmp.height };
  }
  if (!dec) throw new Error(NO_ENCODER);
  const n = dec.tracks.selectedTrack.frameCount;
  let long = 960, rate = 1_500_000;
  for (let i = 0; i < 3; i++) {
    let canvas, ctx, output, src, poster, size, t = 0;
    for (let f = 0; f < n; f++) {
      const { image } = await dec.decode({ frameIndex: f });
      if (!canvas) {
        size = fit(image.displayWidth, image.displayHeight, long);
        canvas = document.createElement('canvas'); canvas.width = size.w; canvas.height = size.h;
        ctx = canvas.getContext('2d');
        output = newOutput();
        src = new MB.CanvasSource(canvas, { codec: await pickCodec(size), quality: new MB.Quality({ bitrate: Math.round(rate) }) });
        output.addVideoTrack(src);
        await output.start();
      }
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size.w, size.h); // mp4 는 투명을 담지 못함
      ctx.drawImage(image, 0, 0, size.w, size.h);
      const sec = (image.duration || 100_000) / 1e6;
      image.close();
      if (!f) poster = posterFrom(canvas, size.w, size.h);
      await src.add(t, sec);
      t += sec;
      if (t > MAX_SEC) throw new Error(`움직이는 GIF는 ${MAX_SEC}초까지 올릴 수 있습니다`);
      onProgress?.(`GIF 바꾸는 중 ${Math.round(((f + 1) / n) * 100)}%`);
    }
    await output.finalize();
    const blob = outBlob(output);
    // 움짤은 누르지 않아도 받아지므로 영상보다 작게
    if (blob.size <= MAX_OUT / 2) return { blob, poster, w: size.w, h: size.h, dur: t, loop: true };
    rate *= (MAX_OUT / 2 / blob.size) * 0.8; long = 720;
  }
  throw new Error('GIF를 충분히 줄이지 못했습니다. 더 짧게 잘라 주세요');
}

async function store(m, info, onProgress) {
  const col = collection(db, 'images');
  const total = Math.ceil(m.blob.size / PART);
  const saved = [];
  try {
    for (let i = 0; i < total; i++) {
      onProgress?.(`올리는 중 ${Math.round((i / total) * 100)}%`);
      const url = await toDataUrl(m.blob.slice(i * PART, (i + 1) * PART));
      const ref = doc(col);
      saved.push(ref);
      await setDoc(ref, { data: url.slice(url.indexOf(',') + 1), kind: 'part', by: info.by, createdAt: serverTimestamp() });
    }
    // 표지 문서는 조각이 모두 올라간 뒤 마지막에
    const ref = await addDoc(col, {
      ...info, data: m.poster, kind: 'video', loop: m.loop, mime: 'video/mp4', parts: saved.map((r) => r.id),
      size: m.blob.size, dur: m.dur, w: m.w, h: m.h, createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    await Promise.allSettled(saved.map((r) => deleteDoc(r))); // 올리다 만 조각 치우기
    throw err;
  }
}

// 결과: { id, muted } — muted 는 소리를 옮기지 못했을 때. 움직이지 않는 GIF 면 null
export async function uploadMedia(file, info, onProgress) {
  if (file.size > MAX_IN) throw new Error('500MB 이하만 올릴 수 있습니다');
  const m = isGif(file) ? await shrinkGif(file, onProgress) : await shrinkVideo(file, onProgress);
  if (!m) return null;
  if (m.dataUrl) {
    const ref = await addDoc(collection(db, 'images'), { ...info, data: m.dataUrl, w: m.w, h: m.h, bytes: m.dataUrl.length, createdAt: serverTimestamp() });
    return { id: ref.id };
  }
  return { id: await store(m, info, onProgress), muted: m.muted };
}
