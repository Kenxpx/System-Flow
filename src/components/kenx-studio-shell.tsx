"use client";

import dynamic from "next/dynamic";

const KenxStudio = dynamic(
  () => import("@/components/kenx-studio").then((module) => module.KenxStudio),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-[#07090d] px-6 text-white">
        <div className="max-w-xl text-center">
          <p className="text-[11px] uppercase tracking-[0.3em] text-[#8fb2ff]">Nervide</p>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.04em]">
            Loading collaborative system design workspace
          </h1>
          <p className="mt-4 text-sm leading-7 text-white/60">
            Initializing the canvas, collaboration layer, and AI copilot.
          </p>
        </div>
      </main>
    ),
  },
);

export function KenxStudioShell() {
  return <KenxStudio />;
}
