// 문서 영상 — images/{id} 가 kind:'video' 이면 그림 대신 영상 자리로 바꿉니다 (markdown.js resolveImages 가 부름)
// 저장 모양: images/{id} = { data: 표지 그림, kind: 'video', loop, mime, parts: [조각 문서 id …], size, dur, w, h }
//           images/{조각} = { data: base64, kind: 'part' } — 문서 하나가 1MB 를 넘을 수 없어 나눠 둠
// 데이터베이스 전송량(무료 한 달 10GB)을 위키 전체가 같이 쓰므로, 소리 있는 영상은 눌렀을 때만 · 움짤은 화면에 가까워졌을 때만 받고
// 한 번 받은 영상은 브라우저에 보관합니다.
const CACHE = 'pw-media';
const CACHE_MAX = 30;
const urls = new Map(); // id → Promise<blob 주소>

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const mb = (n) => `${Math.max(0.1, n / 1048576).toFixed(1)}MB`;

async function download(id, v, onProgress) {
  const key = `${location.origin}/__pw-media/${id}`;
  const store = await globalThis.caches?.open(CACHE).catch(() => null);
  const hit = await store?.match(key).catch(() => null);
  if (hit) return hit.blob();
  const { db, doc, getDoc } = await import('./firebase.js');
  let done = 0;
  const parts = await Promise.all(v.parts.map(async (pid) => {
    const s = await getDoc(doc(db, 'images', pid));
    if (!s.exists()) throw new Error('영상 조각이 없습니다');
    const bytes = Uint8Array.from(atob(s.data().data), (c) => c.charCodeAt(0));
    onProgress?.(++done / v.parts.length);
    return bytes;
  }));
  const blob = new Blob(parts, { type: v.mime || 'video/mp4' });
  if (store) {
    try {
      await store.put(key, new Response(blob, { headers: { 'content-type': blob.type } }));
      const keys = await store.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - CACHE_MAX)).map((k) => store.delete(k)));
    } catch { /* 저장 공간이 차면 보관하지 않고 넘어감 */ }
  }
  return blob;
}

function mediaUrl(id, v, onProgress) {
  if (!urls.has(id)) {
    const p = download(id, v, onProgress).then((b) => URL.createObjectURL(b));
    p.catch(() => urls.delete(id)); // 실패하면 다시 누를 수 있게
    urls.set(id, p);
  }
  return urls.get(id);
}

export function mountVideo(img, id, v) {
  const name = img.getAttribute('alt') || '영상';
  const box = document.createElement('span');
  box.className = 'pw-video' + (v.loop ? ' loop' : '');
  const video = document.createElement('video');
  video.poster = v.data;
  video.preload = 'none';
  video.playsInline = true;
  video.setAttribute('aria-label', name);
  if (v.w && v.h) { video.width = v.w; video.height = v.h; }
  if (v.loop) { video.loop = true; video.muted = true; }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pw-play';
  btn.setAttribute('aria-label', `${name} 재생`);
  btn.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>';
  const label = document.createElement('span');
  const idle = [v.dur ? clock(v.dur) : '', v.size ? mb(v.size) : ''].filter(Boolean).join(' · ');
  label.textContent = idle;
  btn.append(label);
  box.append(video, btn);
  img.replaceWith(box);

  const start = async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    label.textContent = '불러오는 중';
    try {
      const url = await mediaUrl(id, v, (p) => { label.textContent = `불러오는 중 ${Math.round(p * 100)}%`; });
      video.src = url;
      video.controls = !v.loop;
      btn.hidden = true;
      // 아이폰은 받는 동안 「누름」이 끝난 것으로 보고 소리 있는 재생을 막을 수 있음 → 재생 막대로 한 번 더 누르면 됨
      await video.play().catch(() => { if (v.loop) { btn.hidden = false; label.textContent = idle; } });
      if (!v.loop) video.focus({ preventScroll: true });
    } catch (err) {
      console.warn('video', id, err);
      label.textContent = '불러오지 못했어요. 다시 눌러 주세요';
    } finally { btn.disabled = false; }
  };
  btn.addEventListener('click', start);
  if (!v.loop) return;
  // 움짤: 누르면 멈추고 다시 누르면 움직임
  video.addEventListener('click', () => (video.paused ? video.play() : video.pause()));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '200px' });
  io.observe(box);
}
