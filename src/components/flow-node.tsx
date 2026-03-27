"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import clsx from "clsx";
import {
  Activity,
  Boxes,
  Database,
  FilePenLine,
  Globe,
  KeyRound,
  Layers3,
  ServerCog,
  ShieldCheck,
  Waypoints,
} from "lucide-react";

import type { DiagramNode } from "@/lib/diagram-data";

const kindMeta = {
  client: {
    icon: Globe,
    label: "Client",
    ring: "from-[#80c7ff] to-[#2f6df6]",
  },
  gateway: {
    icon: Waypoints,
    label: "Gateway",
    ring: "from-[#8fb2ff] to-[#325ff6]",
  },
  service: {
    icon: ServerCog,
    label: "Service",
    ring: "from-[#e0e7ff] to-[#8fb2ff]",
  },
  database: {
    icon: Database,
    label: "Storage",
    ring: "from-[#b2ffd1] to-[#45d483]",
  },
  cache: {
    icon: Layers3,
    label: "Cache",
    ring: "from-[#ffe3a3] to-[#ffb43d]",
  },
  queue: {
    icon: Boxes,
    label: "Queue",
    ring: "from-[#ffb4b4] to-[#ff6b6b]",
  },
  worker: {
    icon: ShieldCheck,
    label: "Worker",
    ring: "from-[#f5c7ff] to-[#b96eff]",
  },
  monitoring: {
    icon: Activity,
    label: "Observe",
    ring: "from-[#9af7f0] to-[#3cd1c5]",
  },
  auth: {
    icon: KeyRound,
    label: "Auth",
    ring: "from-[#ffd9a8] to-[#ff7d42]",
  },
  note: {
    icon: FilePenLine,
    label: "Note",
    ring: "from-[#f0f0f0] to-[#bdbdbd]",
  },
} as const;

const statusTone = {
  design: "text-zinc-300",
  watch: "text-amber-300",
  live: "text-emerald-300",
} as const;

export function FlowNode({ data, selected }: NodeProps<DiagramNode>) {
  const meta = kindMeta[data.kind];
  const Icon = meta.icon;
  const noteLines = data.notes
    .split(".")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div
      data-nodeid={data.label}
      className={clsx(
        "group relative min-w-[270px] max-w-[270px] overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(18,22,33,0.98),rgba(11,14,22,0.98))] p-4 text-white shadow-[0_22px_60px_rgba(0,0,0,0.42)] transition-all duration-200",
        selected && "border-[#90a9ff] shadow-[0_0_0_1px_rgba(144,169,255,0.9),0_24px_60px_rgba(44,74,173,0.28)]",
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,92,255,0.18),transparent_34%),radial-gradient(circle_at_bottom_left,rgba(78,180,255,0.12),transparent_28%)]" />
      <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3.5 !w-3.5 !border-2 !border-[#0f1420] !bg-[#8fb2ff]"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!h-3.5 !w-3.5 !border-2 !border-[#0f1420] !bg-[#ad8cff]"
      />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={clsx(
                "flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-black shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]",
                meta.ring,
              )}
            >
              <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-white/40">
                {meta.label}
              </p>
              <h3 className="mt-1 text-[15px] font-semibold leading-tight text-white">
                {data.label}
              </h3>
            </div>
          </div>
          <span
            className={clsx(
              "rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.26em]",
              selected ? "border-white/16 bg-white/10 text-white" : "border-white/10 bg-white/5 text-white/70",
            )}
          >
            {data.status}
          </span>
        </div>

        <div className="mt-4 rounded-[22px] border border-white/8 bg-[#0b0f16]/92 p-3">
          <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] text-white/35">
            <span>Notes</span>
            <span className={statusTone[data.status]}>{data.status}</span>
          </div>
          <div className="mt-3 space-y-2.5">
            {noteLines.length > 0 ? (
              noteLines.map((line) => (
                <div
                  key={line}
                  className="rounded-2xl border border-white/6 bg-white/[0.03] px-3 py-2 text-[12px] leading-5 text-white/70"
                >
                  {line}
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 px-3 py-2 text-[12px] leading-5 text-white/45">
                Add ownership, latency budget, and failure plan.
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.24em] text-white/35">
          <span className="rounded-full border border-white/8 bg-white/[0.04] px-2.5 py-1">
            Workflow block
          </span>
          <span>{meta.label}</span>
        </div>
      </div>
    </div>
  );
}
