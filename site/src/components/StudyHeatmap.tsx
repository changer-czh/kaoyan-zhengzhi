import { useMemo, useState } from 'react';
import { getLocalDateKey, type DailyActivityEntry } from '../store/useStudyStore';

interface StudyHeatmapProps {
  dailyActivity: Record<string, DailyActivityEntry>;
}

const WEEKS = 16;

function getLevel(total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0) return 0;
  if (total <= 3) return 1;
  if (total <= 9) return 2;
  if (total <= 19) return 3;
  return 4;
}

function formatReadableDate(key: string, todayKey: string): string {
  const [, m, d] = key.split('-').map(Number);
  if (key === todayKey) return `今天（${m}月${d}日）`;
  return `${m}月${d}日`;
}

export function StudyHeatmap({ dailyActivity }: StudyHeatmapProps) {
  const today = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  }, []);
  const todayKey = useMemo(() => getLocalDateKey(today), [today]);
  const [selectedKey, setSelectedKey] = useState<string>(todayKey);

  const { columns, monthLabels, streak, activeDays, todayTotal } = useMemo(() => {
    // Align grid to Monday..Sunday, ending on the week containing today
    const jsDay = today.getDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDay + 6) % 7; // 0=Mon..6=Sun
    const currentMonday = new Date(today);
    currentMonday.setDate(today.getDate() - mondayOffset);

    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - (WEEKS - 1) * 7);

    const cols: {
      dateKey: string;
      total: number;
      questions: number;
      lectures: number;
      level: 0 | 1 | 2 | 3 | 4;
      isFuture: boolean;
      isToday: boolean;
    }[][] = [];

    const labels: { colIndex: number; text: string }[] = [];
    let lastMonth = -1;

    for (let w = 0; w < WEEKS; w++) {
      const col = [];
      let colMonthForLabel: number | null = null;
      for (let d = 0; d < 7; d++) {
        const cur = new Date(start);
        cur.setDate(start.getDate() + w * 7 + d);
        const key = getLocalDateKey(cur);
        const entry = dailyActivity[key];
        const questions = entry?.questions ?? 0;
        const lectures = entry?.lectures ?? 0;
        const total = questions + lectures;
        const isFuture = cur.getTime() > today.getTime();
        const isToday = key === todayKey;

        if (d === 0 || cur.getDate() === 1) {
          const m = cur.getMonth() + 1;
          if (m !== lastMonth && !isFuture) {
            colMonthForLabel = m;
            lastMonth = m;
          }
        }

        col.push({
          dateKey: key,
          total,
          questions,
          lectures,
          level: isFuture ? 0 : getLevel(total),
          isFuture,
          isToday,
        });
      }
      if (colMonthForLabel !== null) {
        labels.push({ colIndex: w, text: `${colMonthForLabel}月` });
      }
      cols.push(col);
    }

    // Active days across all recorded dates
    let active = 0;
    for (const entry of Object.values(dailyActivity)) {
      if ((entry?.questions ?? 0) + (entry?.lectures ?? 0) > 0) active += 1;
    }

    // Consecutive streak ending today (or yesterday if today is still 0)
    const getTotal = (d: Date) => {
      const e = dailyActivity[getLocalDateKey(d)];
      return (e?.questions ?? 0) + (e?.lectures ?? 0);
    };
    let s = 0;
    const cursor = new Date(today);
    if (getTotal(cursor) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (getTotal(cursor) > 0) {
      s += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    const tEntry = dailyActivity[todayKey];
    const tTotal = (tEntry?.questions ?? 0) + (tEntry?.lectures ?? 0);

    return {
      columns: cols,
      monthLabels: labels,
      streak: s,
      activeDays: active,
      todayTotal: tTotal,
    };
  }, [dailyActivity, today, todayKey]);

  const monthByCol = useMemo(() => {
    const map: Record<number, string> = {};
    for (const item of monthLabels) {
      map[item.colIndex] = item.text;
    }
    return map;
  }, [monthLabels]);

  const selectedEntry = dailyActivity[selectedKey] ?? { questions: 0, lectures: 0 };
  const selectedTotal = selectedEntry.questions + selectedEntry.lectures;

  return (
    <div className="heatmap-section" aria-label="每日学习热力图">
      <div className="heatmap-head">
        <div className="heatmap-stats">
          <span>
            连续<strong>{streak}</strong>天
          </span>
          <span>
            今日<strong>{todayTotal}</strong>项
          </span>
          <span>
            累计活跃<strong>{activeDays}</strong>天
          </span>
        </div>
        <div className="heatmap-legend" aria-hidden="true">
          <span>少</span>
          <span className="heat-swatch" style={{ background: 'var(--heat-0)' }} />
          <span className="heat-swatch" style={{ background: 'var(--heat-1)' }} />
          <span className="heat-swatch" style={{ background: 'var(--heat-2)' }} />
          <span className="heat-swatch" style={{ background: 'var(--heat-3)' }} />
          <span className="heat-swatch" style={{ background: 'var(--heat-4)' }} />
          <span>多</span>
        </div>
      </div>

      <div className="heatmap-body">
        <div className="heatmap-weekdays" aria-hidden="true">
          <span>一</span>
          <span />
          <span>三</span>
          <span />
          <span>五</span>
          <span />
          <span />
        </div>

        <div className="heatmap-main">
          <div className="heatmap-months" aria-hidden="true">
            {columns.map((_, colIdx) => (
              <span key={colIdx} className="heatmap-month-label">
                {monthByCol[colIdx] ?? ''}
              </span>
            ))}
          </div>

          <div className="heatmap-grid" role="grid">
            {columns.map((col, colIdx) => (
              <div key={colIdx} className="heatmap-col" role="row">
                {col.map((cell) => {
                  const isSelected = cell.dateKey === selectedKey;
                  const cls = [
                    'heat-cell',
                    `level-${cell.level}`,
                    cell.isFuture ? 'future' : '',
                    cell.isToday ? 'today' : '',
                    isSelected && !cell.isFuture ? 'selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      className={cls}
                      disabled={cell.isFuture}
                      aria-label={`${cell.dateKey}：刷题 ${cell.questions} 题，讲义 ${cell.lectures} 节`}
                      onClick={() => setSelectedKey(cell.dateKey)}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="heatmap-detail">
        <span>
          {formatReadableDate(selectedKey, todayKey)}
          {selectedTotal > 0
            ? ` · 刷题 ${selectedEntry.questions} 题 · 讲义 ${selectedEntry.lectures} 节`
            : ' · 暂无记录'}
        </span>
        {selectedKey !== todayKey && (
          <button
            type="button"
            className="countdown-edit-link"
            onClick={() => setSelectedKey(todayKey)}
          >
            回到今天
          </button>
        )}
      </div>
    </div>
  );
}
