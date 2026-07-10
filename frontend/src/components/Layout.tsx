import { useEffect, useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function Layout({ children }: { children: ReactNode }) {
  const clock = useClock();
  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark">RR</span>
          <span className="brand-text">
            <span className="brand-title">RUN RATE</span>
            <span className="brand-sub">Bank Liquidity Stress Test</span>
          </span>
        </NavLink>
        <nav className="top-nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            Leaderboard
          </NavLink>
          <NavLink to="/case-studies" className={({ isActive }) => (isActive ? "active" : "")}>
            Case Studies
          </NavLink>
          <NavLink to="/methodology" className={({ isActive }) => (isActive ? "active" : "")}>
            Methodology
          </NavLink>
        </nav>
        <div className="top-spacer" />
        <div className="live-pill">
          <span className="live-dot" />
          {clock.toLocaleDateString("en-US", { month: "short", day: "2-digit" })}{" "}
          {clock.toLocaleTimeString("en-US", { hour12: false })}
        </div>
      </header>
      <main style={{ flex: 1, display: "flex", flexDirection: "column" }}>{children}</main>
      <footer className="footer">
        Run Rate is a portfolio demonstration project. The composite liquidity-risk score is a
        transparent, formula-based stress-test methodology, backtested against three known
        historical bank failures (SVB, Signature, First Republic, March-May 2023) -- it is{" "}
        <strong>not a regulatory tool, a solvency prediction, or investment advice</strong>. Data:
        FDIC BankFind Suite API (real quarterly Call Report financials). See the README and
        Methodology page for the full duration-gap math, composite score formula, and disclosed
        data-gap limitations.
      </footer>
    </div>
  );
}
