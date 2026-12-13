"use client";
import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
} from "lucide-react";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const pad = (n: number) => String(n).padStart(2, "0");

function parseUtcString(value: string) {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]) - 1,
    day: Number(m[3]),
    hour: Number(m[4]),
    minute: Number(m[5]),
  };
}

function formatUtcString(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
) {
  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

function formatDisplayUtc(value: string) {
  const p = parseUtcString(value);
  if (!p) return "";
  return `${pad(p.day)} ${MONTHS_SHORT[p.month]} ${p.year} · ${pad(p.hour)}:${pad(p.minute)} UTC`;
}

function formatLocalHint(value: string) {
  const p = parseUtcString(value);
  if (!p) return "";
  const d = new Date(
    Date.UTC(p.year, p.month, p.day, p.hour, p.minute),
  );
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function UtcDateTimePicker({
  name,
  label,
  defaultValue,
  placeholder,
  onChange,
}: {
  name: string;
  label: string;
  defaultValue: string;
  placeholder: string;
  onChange?: () => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const parsed = parseUtcString(value);
  const nowUtc = new Date();
  const [viewYear, setViewYear] = useState(
    parsed?.year ?? nowUtc.getUTCFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    parsed?.month ?? nowUtc.getUTCMonth(),
  );

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const commit = (next: string) => {
    setValue(next);
    onChange?.();
  };

  const selectDay = (day: number) => {
    const hour = parsed?.hour ?? nowUtc.getUTCHours();
    const minute = parsed?.minute ?? nowUtc.getUTCMinutes();
    commit(formatUtcString(viewYear, viewMonth, day, hour, minute));
  };

  const setTime = (hour: number, minute: number) => {
    const base = parsed ?? {
      year: nowUtc.getUTCFullYear(),
      month: nowUtc.getUTCMonth(),
      day: nowUtc.getUTCDate(),
    };
    commit(formatUtcString(base.year, base.month, base.day, hour, minute));
  };

  const applyOffsetMinutes = (minutes: number) => {
    const d = new Date(Date.now() + minutes * 60_000);
    const next = formatUtcString(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      d.getUTCHours(),
      d.getUTCMinutes(),
    );
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
    commit(next);
  };

  const shiftMonth = (delta: -1 | 1) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const firstWeekday = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const todayY = nowUtc.getUTCFullYear();
  const todayM = nowUtc.getUTCMonth();
  const todayD = nowUtc.getUTCDate();

  const display = formatDisplayUtc(value);
  const localHint = formatLocalHint(value);

  return (
    <div className="a-dt-field" ref={rootRef}>
      <span className="a-dt-label">{label}</span>
      <input type="hidden" name={name} value={value} />
      <div className={`a-dt-trigger ${open ? "open" : ""}`}>
        <button
          type="button"
          className="a-dt-trigger-btn"
          aria-expanded={open}
          onClick={() => {
            if (!open && parsed) {
              setViewYear(parsed.year);
              setViewMonth(parsed.month);
            }
            setOpen((prev) => !prev);
          }}
        >
          <Calendar size={14} className="a-dt-icon" />
          <span className={display ? "a-dt-val" : "a-dt-placeholder"}>
            {display || placeholder}
          </span>
        </button>
        {value && (
          <button
            type="button"
            className="a-dt-clear"
            aria-label={`Clear ${label}`}
            title="Clear date"
            onClick={() => commit("")}
          >
            <X size={13} />
          </button>
        )}
      </div>
      {localHint && (
        <span className="a-dt-local">Your local time: {localHint}</span>
      )}

      {open && (
        <div className="a-dt-popover" role="dialog" aria-label={label}>
          <div className="a-dt-cal-head">
            <button
              type="button"
              className="a-dt-nav"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={14} />
            </button>
            <strong>
              {MONTHS[viewMonth]} {viewYear}
            </strong>
            <button
              type="button"
              className="a-dt-nav"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="a-dt-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="a-dt-grid">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <span key={`e-${i}`} className="a-dt-empty" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const isSelected =
                parsed?.year === viewYear &&
                parsed?.month === viewMonth &&
                parsed?.day === day;
              const isToday =
                todayY === viewYear && todayM === viewMonth && todayD === day;
              return (
                <button
                  key={day}
                  type="button"
                  className={`a-dt-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
                  onClick={() => selectDay(day)}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="a-dt-time-row">
            <span className="a-dt-time-label">
              <Clock size={13} /> Time (UTC)
            </span>
            <div className="a-dt-time-selects">
              <select
                aria-label="UTC hour"
                value={parsed?.hour ?? nowUtc.getUTCHours()}
                onChange={(e) =>
                  setTime(
                    Number(e.target.value),
                    parsed?.minute ?? nowUtc.getUTCMinutes(),
                  )
                }
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {pad(h)}
                  </option>
                ))}
              </select>
              <span>:</span>
              <select
                aria-label="UTC minute"
                value={parsed?.minute ?? nowUtc.getUTCMinutes()}
                onChange={(e) =>
                  setTime(
                    parsed?.hour ?? nowUtc.getUTCHours(),
                    Number(e.target.value),
                  )
                }
              >
                {Array.from({ length: 60 }, (_, m) => (
                  <option key={m} value={m}>
                    {pad(m)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="a-dt-presets">
            <button type="button" onClick={() => applyOffsetMinutes(0)}>
              Now
            </button>
            <button type="button" onClick={() => applyOffsetMinutes(60)}>
              +1h
            </button>
            <button type="button" onClick={() => applyOffsetMinutes(60 * 24)}>
              +24h
            </button>
            <button type="button" onClick={() => applyOffsetMinutes(60 * 24 * 7)}>
              +7d
            </button>
            <button
              type="button"
              className="done"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
