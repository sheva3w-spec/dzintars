// Хранит приложение на телефоне: без интернета берёт из памяти,
// с интернетом сначала проверяет новую версию.
const CACHE = "dzintars-v8";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-512.png",
  "content/part1.json", "content/part2.json", "content/grammar.json", "content/phrases.json", "audio/index.json"];
// озвучка алфавита: 33 буквы + 33 слова-примера
for (let i = 0; i < 33; i++) FILES.push("audio/ABCA_" + i + ".wav", "audio/ABCW_" + i + ".wav");

// озвучка фраз для урока на слух (audio/F{тема}_{фраза}.wav) — чтобы урок шёл без интернета
const phraseAudio = () => fetch("content/phrases.json").then(r => r.json())
  .then(d => d.themes.flatMap((t, ti) => t.f.map((_, fi) => "audio/F" + ti + "_" + fi + ".wav"))).catch(() => []);

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES).then(phraseAudio).then(list => c.addAll(list).catch(() => {})))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  // модель распознавания и библиотека с других сайтов — не трогаем, они кэшируются сами
  if (new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    // страница: сеть, если есть; иначе сохранённая копия
    e.respondWith(
      fetch(e.request)
        .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put("index.html", copy)); return r; })
        .catch(() => caches.match("index.html"))
    );
    return;
  }
  // остальное: из памяти, а то, что скачали впервые (озвучка), — сохраняем для офлайна
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }))
  );
});
