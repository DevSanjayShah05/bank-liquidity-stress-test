import {
  CartesianGrid, Legend, Line, LineChart, ReferenceArea, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { fmtQuarter } from "../format";

export interface TrajectorySeries {
  key: string;
  label: string;
  color: string;
  points: { repdte: string; risk_score: number }[];
  failureQuarter?: string | null;
}

interface Props {
  series: TrajectorySeries[];
  height?: number;
}

function TrajectoryTip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rc-tip">
      <div className="t-date">{fmtQuarter(label)}</div>
      {payload.map((p: any) => (
        <div className="t-row" key={p.dataKey}>
          <span className="swatch" style={{ background: p.color }} />
          <span className="t-name">{p.name}</span>
          <span className="t-val">{p.value?.toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
}

/** Merges N per-bank point arrays (same 8 quarters) into one row-per-quarter
 * dataset keyed by series.key, the shape Recharts wants for multi-line. */
function mergeSeries(series: TrajectorySeries[]) {
  const byQuarter = new Map<string, Record<string, number | string>>();
  for (const s of series) {
    for (const pt of s.points) {
      const row = byQuarter.get(pt.repdte) ?? { repdte: pt.repdte };
      row[s.key] = pt.risk_score;
      byQuarter.set(pt.repdte, row);
    }
  }
  return [...byQuarter.values()].sort((a, b) => String(a.repdte).localeCompare(String(b.repdte)));
}

export function RiskScoreTrajectoryChart({ series, height = 260 }: Props) {
  const data = mergeSeries(series);
  const failureQuarters = series
    .filter((s) => s.failureQuarter)
    .map((s) => ({ key: s.key, color: s.color, repdte: s.failureQuarter! }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 6, right: 14, left: -6, bottom: 0 }}>
        <ReferenceArea y1={55} y2={100} fill="var(--t-critical)" fillOpacity={0.05} />
        <ReferenceArea y1={40} y2={55} fill="var(--t-elevated)" fillOpacity={0.04} />
        <ReferenceArea y1={25} y2={40} fill="var(--t-watch)" fillOpacity={0.03} />
        <CartesianGrid stroke="var(--grid)" strokeDasharray="2 4" vertical={false} />
        <XAxis
          dataKey="repdte"
          tickFormatter={(d) => fmtQuarter(d)}
          stroke="var(--muted)"
          tick={{ fill: "var(--muted)", fontSize: 10.5, fontFamily: "var(--mono)" }}
          tickLine={false}
        />
        <YAxis
          domain={[0, 100]}
          stroke="var(--muted)"
          tick={{ fill: "var(--muted)", fontSize: 10.5, fontFamily: "var(--mono)" }}
          tickLine={false}
          width={30}
        />
        <Tooltip content={<TrajectoryTip />} cursor={{ stroke: "var(--muted)", strokeDasharray: "3 3" }} />
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            dot={{ r: 3, fill: s.color, strokeWidth: 0 }}
            activeDot={{ r: 5 }}
            connectNulls
          />
        ))}
        {failureQuarters.map((f) => (
          <ReferenceLine
            key={f.key}
            x={f.repdte}
            stroke={f.color}
            strokeDasharray="4 3"
            strokeWidth={1.5}
          />
        ))}
        {series.length > 1 && (
          <Legend wrapperStyle={{ fontSize: 11, color: "var(--ink-2)" }} iconType="line" iconSize={14} />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}
