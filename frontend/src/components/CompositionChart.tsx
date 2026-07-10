import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fmtQuarter, fmtUsdCompact } from "../format";

interface Props {
  data: { repdte: string; a: number; b: number }[];
  labelA: string;
  labelB: string;
  height?: number;
}

function CompositionTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tip">
      <div className="t-date">{fmtQuarter(label)}</div>
      {payload.map((p: any) => (
        <div className="t-row" key={p.dataKey}>
          <span className="swatch" style={{ background: p.color }} />
          <span className="t-name">{p.name}</span>
          <span className="t-val">{fmtUsdCompact(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Generic two-series 100%-stacked-by-value bar chart, fixed categorical
 * order (slot 1 = blue, slot 2 = aqua) -- used for both the asset
 * composition (securities vs. other assets) and deposit mix (uninsured vs.
 * insured) views. */
export function CompositionChart({ data, labelA, labelB, height = 220 }: Props) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 6, right: 10, left: -6, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" strokeDasharray="2 4" vertical={false} />
        <XAxis
          dataKey="repdte"
          tickFormatter={(d) => fmtQuarter(d)}
          stroke="var(--muted)"
          tick={{ fill: "var(--muted)", fontSize: 10.5, fontFamily: "var(--mono)" }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => fmtUsdCompact(v)}
          stroke="var(--muted)"
          tick={{ fill: "var(--muted)", fontSize: 10.5, fontFamily: "var(--mono)" }}
          tickLine={false}
          width={48}
        />
        <Tooltip content={<CompositionTip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
        <Bar dataKey="a" name={labelA} stackId="mix" fill="var(--s-1)" radius={[0, 0, 0, 0]} />
        <Bar dataKey="b" name={labelB} stackId="mix" fill="var(--s-2)" radius={[3, 3, 0, 0]} />
        <Legend wrapperStyle={{ fontSize: 11, color: "var(--ink-2)" }} iconType="square" iconSize={9} />
      </BarChart>
    </ResponsiveContainer>
  );
}
