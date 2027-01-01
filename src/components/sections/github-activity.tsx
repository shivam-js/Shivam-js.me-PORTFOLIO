"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { FaGithub } from "react-icons/fa6";
import type { ContributionDay, GitHubContributionsData } from "@/lib/github";

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-[#ebedf0] dark:bg-[#161b22]",
  1: "bg-[#9be9a8] dark:bg-[#0e4429]",
  2: "bg-[#40c463] dark:bg-[#006d32]",
  3: "bg-[#30a14e] dark:bg-[#26a641]",
  4: "bg-[#216e39] dark:bg-[#39d353]",
};

const DAY_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

export function GitHubActivity({
  yearsData,
}: {
  yearsData: GitHubContributionsData[];
}) {
  const [selectedYear, setSelectedYear] = useState<number>(
    yearsData[0]?.year ?? new Date().getFullYear()
  );
  const [selectedDay, setSelectedDay] = useState<ContributionDay | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const data =
    yearsData.find((entry) => entry.year === selectedYear) ?? yearsData[0];

  // On narrow screens, scroll directly to the latest active contribution column so real dots are visible immediately
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !data) return;
    if (el.scrollWidth <= el.clientWidth) return;

    let lastActiveCol = -1;
    for (let col = data.weeks.length - 1; col >= 0; col--) {
      if (data.weeks[col].some((d) => d && (d.count > 0 || d.level > 0))) {
        lastActiveCol = col;
        break;
      }
    }

    if (lastActiveCol <= 6) {
      el.scrollLeft = 0;
    } else if (lastActiveCol >= data.weeks.length - 8) {
      el.scrollLeft = el.scrollWidth;
    } else {
      const approxPerCol = el.scrollWidth / data.weeks.length;
      el.scrollLeft = Math.max(0, lastActiveCol * approxPerCol - el.clientWidth / 2);
    }
  }, [data]);

  if (!data || data.weeks.length === 0) return null;

  const summaryStats = [
    { label: `Total ${data.year}`, value: data.total.toLocaleString() },
    { label: "Active days", value: String(data.activeDays) },
    { label: "Best streak", value: `${data.longestStreak}d` },
    { label: "Current streak", value: `${data.currentStreak}d` },
  ];

  return (
    <section id="activity" className="border-b border-border">
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow mb-4">05 — Activity</p>
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-4xl">
              GitHub Contributions
            </h2>
            <p className="mt-2.5 max-w-xl text-sm text-muted">
              Synced directly from my live GitHub calendar — showing exact annual commits, PRs, and repository activity in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Year switcher matching GitHub's exact calendar tabs */}
            {yearsData.length > 1 && (
              <div
                role="tablist"
                aria-label="Contribution year"
                className="inline-flex items-center rounded-md border border-border bg-surface p-0.5"
              >
                {yearsData.map((entry) => {
                  const active = entry.year === data.year;
                  return (
                    <button
                      key={entry.year}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedYear(entry.year);
                        setSelectedDay(null);
                      }}
                      className={`rounded px-2.5 py-1 font-mono text-xs transition-colors ${
                        active
                          ? "bg-accent text-accent-foreground font-medium"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {entry.year}
                    </button>
                  );
                })}
              </div>
            )}

            <a
              href={`https://github.com/${data.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-md border border-border bg-surface px-3.5 py-2 font-mono text-xs text-ink transition-colors hover:border-accent/40 hover:text-accent"
            >
              <FaGithub className="h-3.5 w-3.5" />
              @{data.username}
              <ArrowUpRight className="h-3.5 w-3.5 text-muted" />
            </a>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45 }}
          className="mt-10 rounded-xl border border-border bg-surface p-4 sm:p-6"
        >
          {/* Header: exact calendar-year heading + compact metrics */}
          <div className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#26a641] dark:bg-[#39d353] animate-subtle-pulse" />
              <p className="font-mono text-xs font-medium text-ink sm:text-sm">
                {data.heading}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-5">
              {summaryStats.map((stat) => (
                <div key={stat.label} className="flex items-baseline gap-1.5">
                  <span className="font-mono text-sm font-semibold text-ink">
                    {stat.value}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Contribution heatmap grid — pixel-exact alignment on desktop & smooth horizontal scroll on mobile */}
          <div
            ref={scrollContainerRef}
            className="no-scrollbar mt-5 overflow-x-auto pb-1 touch-pan-x"
          >
            <div className="mx-auto flex w-max flex-col">
              {/* Month labels aligned to exact week columns */}
              <div className="mb-2 flex items-center pl-8">
                <div className="flex gap-[3px]">
                  {data.weeks.map((_, colIdx) => {
                    const found = data.monthLabels.find((m) => m.col === colIdx);
                    return (
                      <div
                        key={colIdx}
                        className="relative h-3.5 w-[12px] shrink-0 sm:w-[14px] lg:w-[15px]"
                      >
                        {found && (
                          <span className="absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] leading-none text-muted">
                            {found.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Day labels + 7x53 cells */}
              <div className="flex items-start gap-2">
                <div className="flex w-6 shrink-0 flex-col gap-[3px] font-mono text-[9px] leading-none text-muted">
                  {DAY_LABELS.map((label, i) => (
                    <div
                      key={i}
                      className="flex h-[12px] items-center sm:h-[14px] lg:h-[15px]"
                    >
                      {label}
                    </div>
                  ))}
                </div>

                <div
                  className="flex gap-[3px]"
                  onMouseLeave={() => setSelectedDay(null)}
                >
                  {data.weeks.map((week, colIdx) => (
                    <div key={colIdx} className="flex flex-col gap-[3px]">
                      {week.map((day, rowIdx) =>
                        day ? (
                          <button
                            key={day.date}
                            type="button"
                            aria-label={day.tooltip}
                            onMouseEnter={() => setSelectedDay(day)}
                            onFocus={() => setSelectedDay(day)}
                            onClick={() => setSelectedDay(day)}
                            className={`h-[12px] w-[12px] shrink-0 rounded-[2px] border border-black/[0.06] transition-transform duration-100 hover:scale-125 hover:ring-1 hover:ring-ink/40 focus-visible:scale-125 sm:h-[14px] sm:w-[14px] lg:h-[15px] lg:w-[15px] dark:border-white/[0.05] ${LEVEL_CLASSES[day.level]} ${
                              selectedDay?.date === day.date
                                ? "scale-125 ring-1 ring-ink/60"
                                : ""
                            }`}
                          />
                        ) : (
                          <span
                            key={`empty-${colIdx}-${rowIdx}`}
                            className="h-[12px] w-[12px] shrink-0 sm:h-[14px] sm:w-[14px] lg:h-[15px] lg:w-[15px]"
                            aria-hidden="true"
                          />
                        )
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Footer: interactive readout + GitHub legend */}
          <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-h-[1rem] font-mono text-[11px] text-muted">
              {selectedDay ? (
                <span className="text-ink">{selectedDay.tooltip}</span>
              ) : (
                "Hover or tap any square to inspect daily activity"
              )}
            </p>

            <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
              <span>Less</span>
              {([0, 1, 2, 3, 4] as const).map((level) => (
                <span
                  key={level}
                  className={`h-[11px] w-[11px] rounded-[2px] border border-black/[0.06] dark:border-white/[0.05] ${LEVEL_CLASSES[level]}`}
                  aria-hidden="true"
                />
              ))}
              <span>More</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
