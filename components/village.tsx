"use client";

import { useEffect, useRef } from "react";
import type { Shot } from "@/lib/shots";

type Scene = { setNight: (night: boolean) => void; dispose: () => void };

const isNight = () => localStorage.getItem("fizzy-theme") === "dark";

export default function Village({ shot = "home" }: { shot?: Shot }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let scene: Scene | undefined;
    let gone = false;
    import("@/lib/village")
      .then(({ mountVillage }) => {
        if (!gone && canvas.current) scene = mountVillage(canvas.current, isNight(), shot);
      })
      // Without WebGL the painted sky behind the canvas remains.
      .catch((error) => console.warn("Village could not start", error));
    const onTheme = () => scene?.setNight(isNight());
    window.addEventListener("fizzy-theme-change", onTheme);
    window.addEventListener("storage", onTheme);
    return () => {
      gone = true;
      window.removeEventListener("fizzy-theme-change", onTheme);
      window.removeEventListener("storage", onTheme);
      scene?.dispose();
    };
  }, [shot]);

  return <canvas ref={canvas} aria-hidden="true" className="village-canvas" />;
}
