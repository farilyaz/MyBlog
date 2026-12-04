"use client";

import Icon, { type IconName } from "@/components/icons";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Island } from "@/lib/island";
import type { createIslandAudio } from "@/lib/island-audio";

type Post = { slug: string; title: string };
type Audio = ReturnType<typeof createIslandAudio>;

const AREA_NAMES = ["Village", "Windmill", "River", "Onsen", "Shrine", "Station"];
const MOOD_NAMES = ["Morning mist", "Red Fuji", "Moonlight"];
const MOOD_NIGHT = [0, 0.12, 1];

const socials: { name: IconName; url: string }[] = [
  { name: "X", url: "https://x.com/farilyaz" },
  { name: "GitHub", url: "https://github.com/farilyaz" },
  { name: "LinkedIn", url: "https://linkedin.com/in/farzeenilyaszargar" },
  { name: "Email", url: "mailto:farzeenilyaszargar@gmail.com" },
];

function download(blob: Blob | null, name: string) {
  if (!blob) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export default function IslandHome({ posts }: { posts: Post[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const island = useRef<Island | null>(null);
  const audio = useRef<Audio | null>(null);
  const [catches, setCatches] = useState(0);
  const [area, setArea] = useState<number | null>(0);
  const [mood, setMood] = useState(0);
  const [snow, setSnow] = useState(false);
  const [cycle, setCycle] = useState(false);
  const [glow, setGlow] = useState(true);
  const [music, setMusic] = useState(false);
  const [sound, setSound] = useState(false);
  const [recording, setRecording] = useState(false);
  const [panel, setPanel] = useState<"blogs" | "guide" | null>(null);
  const [status, setStatus] = useState("A small island that keeps its own hours.");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    import("@/lib/island")
      .then(({ mountIsland }) => {
        if (gone || !canvas.current) return;
        island.current = mountIsland(canvas.current, {
          onCatch: setCatches,
          onStatus: setStatus,
          onAreaLeft: () => setArea(null),
          onEvent: (e) => audio.current?.play(e),
        });
        if (localStorage.getItem("fizzy-theme") === "dark") {
          island.current.setMood(2);
          setMood(2);
        }
      })
      .catch((error) => {
        console.warn("Island could not start", error);
        setFailed(true);
      });
    return () => {
      gone = true;
      island.current?.dispose();
      island.current = null;
      audio.current?.dispose();
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    if (!cycle) return;
    const id = window.setInterval(() => {
      setMood((m) => {
        const n = (m + 1) % MOOD_NAMES.length;
        island.current?.setMood(n);
        audio.current?.setNight(MOOD_NIGHT[n]);
        return n;
      });
    }, 12000);
    return () => window.clearInterval(id);
  }, [cycle]);

  useEffect(() => {
    if (!panel) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [panel]);

  const getAudio = async () => {
    if (!audio.current) {
      const { createIslandAudio } = await import("@/lib/island-audio");
      audio.current = createIslandAudio();
      audio.current.setNight(MOOD_NIGHT[mood]);
    }
    return audio.current;
  };

  const go = (i: number) => {
    setArea(i);
    setPanel(null);
    island.current?.goto(i);
  };
  const nextMood = () => {
    const n = (mood + 1) % MOOD_NAMES.length;
    setMood(n);
    island.current?.setMood(n);
    audio.current?.setNight(MOOD_NIGHT[n]);
  };

  return (
    <main className="isle">
      <canvas ref={canvas} className="isle-canvas" aria-label="A pixel-art island you can drag around. Tap the fisherman, windmill, train, pagoda or hot springs." />
      {failed && <p className="isle-fallback">This island needs WebGL to draw. The blogs are still here.</p>}
      <h1 className="sr-only">Farzeen Ilyas Zargar</h1>

      <header className="isle-tl">
        <p className="isle-title">
          fizzy <span aria-live="polite">{catches}</span>
          <span className="sr-only"> fish caught</span>
        </p>
        <p className="isle-sub">
          <button type="button" onClick={() => setPanel(panel === "blogs" ? null : "blogs")} aria-expanded={panel === "blogs"}>
            Blogs
          </button>
          <span aria-hidden="true">·</span>
          <Link href="/about">About</Link>
          <span aria-hidden="true">·</span>
          <span className="max-sm:hidden">drag to roam · six areas</span>
          <span className="sm:hidden">drag to roam</span>
        </p>
        <p className="isle-socials">
          {socials.map((s) => (
            <a key={s.name} href={s.url} aria-label={s.name} target={s.url.startsWith("mailto:") ? undefined : "_blank"} rel="noreferrer">
              <Icon name={s.name} size={14} />
            </a>
          ))}
        </p>
        {panel === "blogs" && (
          <nav className="isle-panel" aria-label="Blogs">
            <h2>Blogs</h2>
            {posts.map((p) => (
              <Link key={p.slug} href={`/${p.slug}`}>
                {p.title}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <nav className="isle-tc" aria-label="Areas">
        {AREA_NAMES.map((name, i) => (
          <button key={name} type="button" aria-current={area === i ? "true" : undefined} onClick={() => go(i)}>
            {name}
          </button>
        ))}
      </nav>

      <div className="isle-tr">
        <button type="button" onClick={() => { setSnow(!snow); island.current?.setSnow(!snow); }} aria-pressed={snow}>
          {snow ? "Snow" : "Clear"}
        </button>
        <button type="button" onClick={() => setCycle(!cycle)} aria-pressed={cycle}>
          Cycle <b>{cycle ? "on" : "off"}</b>
        </button>
        <button type="button" onClick={() => { setGlow(!glow); island.current?.setGlow(!glow); }} aria-pressed={glow}>
          Glow <b>{glow ? "on" : "off"}</b>
        </button>
        <button type="button" onClick={nextMood} className="isle-strong" aria-label={`Mood: ${MOOD_NAMES[mood]}. Change mood`}>
          {MOOD_NAMES[mood]}
        </button>
        <button type="button" onClick={() => setPanel(panel === "guide" ? null : "guide")} aria-expanded={panel === "guide"}>
          Guide
        </button>
        {panel === "guide" && (
          <div className="isle-panel isle-guide" role="dialog" aria-label="Guide">
            <h2>Guide</h2>
            <p>Drag to roam, scroll or pinch to zoom.</p>
            <p>Tap the fisherman to reel one in. Each catch counts.</p>
            <p>Tap the windmill, the train, the pagoda, the hot springs, the koi pond or the waterwheel.</p>
            <p>Change the mood, let it snow, and record four seconds to share.</p>
          </div>
        )}
      </div>

      <p className="isle-bl" aria-live="polite">
        {status}
      </p>

      <div className="isle-br">
        <button type="button" onClick={async () => download((await island.current?.screenshot()) ?? null, "fizzy-island.png")}>
          Screenshot
        </button>
        <button
          type="button"
          disabled={recording}
          onClick={async () => {
            if (!island.current) return;
            setRecording(true);
            const blob = await island.current.record(4);
            setRecording(false);
            download(blob, blob?.type === "video/mp4" ? "fizzy-island.mp4" : "fizzy-island.webm");
          }}
        >
          {recording ? "Recording…" : "Rec 4s"}
        </button>
        <button type="button" onClick={async () => { (await getAudio()).setMusic(!music); setMusic(!music); }} aria-pressed={music}>
          Music <b>{music ? "on" : "off"}</b>
        </button>
        <button type="button" onClick={async () => { (await getAudio()).setSound(!sound); setSound(!sound); }} aria-pressed={sound}>
          Sound <b>{sound ? "on" : "off"}</b>
        </button>
      </div>
    </main>
  );
}
