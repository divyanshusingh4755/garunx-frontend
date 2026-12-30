import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { DASHBOARD_PERIODS, getDashboardDateRange, getISTToday } from "../dashboardFilters";
import shell from "../dashboardShell.module.css";

export default function DashboardFilters({ value, onChange, disabled = false }) {
  const [period, setPeriod] = useState(value.period);
  const [startDate, setStartDate] = useState(value.startDate);
  const [endDate, setEndDate] = useState(value.endDate);
  const [error, setError] = useState("");
  const apply = (nextPeriod) => {
    try {
      const range = getDashboardDateRange(nextPeriod, { startDate, endDate });
      setError("");
      setStartDate(range.startDate);
      setEndDate(range.endDate);
      onChange(range);
    } catch (err) {
      setError(err.message);
    }
  };
  return (
    <section className={shell.filters} aria-label="Analytics period">
      <div className={shell.filterLabel}>
        <CalendarDays size={19} />
        <div>
          <strong>Reporting period</strong>
          <small>{value.label} · IST</small>
        </div>
      </div>
      <div className={shell.filterControls}>
        <select
          aria-label="Date range"
          value={period}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value;
            setPeriod(next);
            setError("");
            if (next !== "custom") apply(next);
          }}
        >
          {DASHBOARD_PERIODS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {period === "custom" && (
          <>
            <label>
              From
              <input
                type="date"
                value={startDate}
                max={endDate || getISTToday()}
                disabled={disabled}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </label>
            <label>
              To
              <input
                type="date"
                value={endDate}
                min={startDate}
                max={getISTToday()}
                disabled={disabled}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </label>
            <button disabled={disabled} type="button" onClick={() => apply(period)}>
              Apply
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className={shell.filterError}>
          {error}
        </p>
      )}
    </section>
  );
}
