import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
  ReferenceArea,
} from "recharts";

export default function Curve({ data, index, color }) {
  const rows = useMemo(
    () => data.time.map((time, i) => ({ time, level: data.levels[i] })),
    [data],
  );
  const max = Math.max(data.peak_value, data.threshold) * 1.14;
  const split = Math.max(0, 1 - data.threshold / data.peak_value);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={rows}
        margin={{ top: 10, right: 22, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id="level" x1="0" x2="0" y1="0" y2="1">
            <stop offset={split} stopColor="#ff5058" />
            <stop offset={split} stopColor="#00d2ff" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#20292f" />
        <XAxis
          dataKey="time"
          type="number"
          domain={[0, 24]}
          ticks={[0, 4, 8, 12, 16, 20, 24]}
          tickFormatter={(v) => v + " h"}
          stroke="#9caeb9"
          tickLine={false}
        />
        <YAxis
          width={36}
          domain={[0, max]}
          allowDataOverflow
          ticks={[0, max / 4, max / 2, (3 * max) / 4, max]}
          tickFormatter={(v) => Number(v.toFixed(1))}
          stroke="#9caeb9"
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={{ background: "#080e13", borderColor: "#31434c" }}
          itemStyle={{ color: "white" }}
          labelFormatter={(v) => Number(v).toFixed(2) + " h"}
          formatter={(v) => [Number(v).toFixed(2) + " mg/L", "Level"]}
        />
        <ReferenceArea
          y1={data.threshold}
          y2={max}
          fill="#ff4242"
          fillOpacity={0.07}
        />
        <ReferenceLine
          y={data.threshold}
          stroke="#ff5058"
          strokeDasharray="5 4"
        />
        <Area
          dataKey="level"
          type="linear"
          isAnimationActive={false}
          stroke="url(#level)"
          strokeWidth={2.5}
          fill="url(#level)"
          fillOpacity={0.15}
        />
        <ReferenceLine
          x={data.time[index]}
          stroke={color}
          strokeDasharray="3 3"
          isFront
        />
        <ReferenceDot
          x={data.peak_time}
          y={data.peak_value}
          r={4}
          fill="white"
          stroke="#111"
          isFront
        />
        <ReferenceDot
          x={data.time[index]}
          y={data.levels[index]}
          r={5}
          fill={color}
          stroke="white"
          strokeWidth={2}
          isFront
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
