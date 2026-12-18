"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function PipelineChart({ data }: { data: Array<{ label: string; count: number }> }) {
  if (data.every((item) => item.count === 0)) return null;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 40 }}>
          <XAxis dataKey="label" interval={0} angle={-30} textAnchor="end" height={60} tick={{ fontSize: 11, fill: "#71717A" }} />
          <YAxis allowDecimals={false} width={28} tick={{ fontSize: 11, fill: "#71717A" }} />
          <Tooltip cursor={{ fill: "#EAF3EE" }} />
          <Bar dataKey="count" fill="#245745" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
