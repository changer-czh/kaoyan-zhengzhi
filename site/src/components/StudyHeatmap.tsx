import { X } from 'lucide-react';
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
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const { columns, monthLabels } = useMemo(() => {
    const jsDay = today.getDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDay + 6) % 7; // 0=Mon..6=Sun
    const currentMonday = new Date(today);
    currentMonday.setDate(today.getDate() - mondayOffset);

    const start = new Date(currentMonday);
    start.setDate(currentMonday.getDate() - (WEEKS - 1) * 7);

    const cols: {
      dateKey: string;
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

    return { columns: cols, monthLabels: labels };
  }, [dailyActivity, today, todayKey]);

  const monthByCol = useMemo(() => {
    const map: Record<number, string> = {};
    for (const item of monthLabels) {
      map[item.colIndex] = item.text;
    }
    return map;
  }, [monthLabels]);

  const selectedEntry = selectedKey
    ? dailyActivity[selectedKey] ?? { questions: 0, lectures: 0 }
    : null;
  const selectedTotal = selectedEntry
    ? selectedEntry.questions + selectedEntry.lectures
    : 0;

  return (
    <div className="heatmap-section" aria-label="每日学习热力图">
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
                      onClick={() =>
                        setSelectedKey((prev) =>
                          prev === cell.dateKey ? null : cell.dateKey
                        )
                      }
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="heatmap-foot-row">
        {selectedKey && selectedEntry ? (
          <div className="heatmap-detail-inline">
            <span>
              {formatReadableDate(selectedKey, todayKey)}
              {selectedTotal > 0
                ? ` · 刷题 ${selectedEntry.questions} · 讲义 ${selectedEntry.lectures}`
                : ' · 暂无记录'}
            </span>
            <button
              type="button"
              className="heatmap-close-btn"
              aria-label="收起明细"
              onClick={() => setSelectedKey(null)}
            >
              <X size={13} />
            </button>
          </div>
        ) : (
          <span />
        )}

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
    </div>
  );
}
