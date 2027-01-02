import { Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  ALL_QUESTIONS,
  CHECKPOINT_SETS,
  CONTENT_SUMMARY,
  CONTENT_VERSION,
  LECTURE_NOTES,
  PALETTES,
  QUIZ_SETS,
  UPDATED_AT,
  type FontScale,
  type PaletteId,
  type ThemeMode,
} from '../data';
import type { StudyState } from '../store/useStudyStore';

interface SettingsSheetProps {
  state: StudyState;
  onSetTheme: (theme: ThemeMode) => void;
  onSetPalette: (palette: PaletteId) => void;
  onSetFontScale: (scale: FontScale) => void;
  onSetExamGoal: (examDate: string, examLabel: string) => void;
  onOpenPk: () => void;
  onExport: () => string;
  onImport: (json: string) => void;
  onReset: () => void;
  showToast: (msg: string) => void;
}

export function SettingsSheet({
  state,
  onSetTheme,
  onSetPalette,
  onSetFontScale,
  onSetExamGoal,
  onOpenPk,
  onExport,
  onImport,
  onReset,
  showToast,
}: SettingsSheetProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draftLabel, setDraftLabel] = useState(state.examLabel);
  const [draftDate, setDraftDate] = useState(state.examDate);

  useEffect(() => {
    setDraftLabel(state.examLabel);
    setDraftDate(state.examDate);
  }, [state.examLabel, state.examDate]);

  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Boolean((window.navigator as any).standalone);

  const handleDownloadBackup = () => {
    const json = onExport();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `政治研习备份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('备份已导出');
  };

  return (
    <main className="page-container">
      <header className="home-header">
        <div>
          <div className="eyebrow">阅读偏好与桌面安装</div>
          <h1 className="home-title">设置</h1>
        </div>
      </header>

      <section className="settings-group">
        <h2 className="settings-group-title">双人 PK 搭子</h2>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">
              {state.pkConfig
                ? `${state.pkConfig.nickname}（席位 ${state.pkConfig.seat}）`
                : '尚未绑定双人小队'}
            </div>
            <div className="settings-row-sub">
              {state.pkConfig
                ? `小队暗号：${state.pkConfig.roomCode} · 自动云端同步`
                : '填共同暗号即可与朋友每天每周实时 PK'}
            </div>
          </div>
          <button type="button" className="text-action primary" onClick={onOpenPk}>
            {state.pkConfig ? '查看 / 管理' : '去绑定'}
          </button>
        </div>
      </section>

      <section className="settings-group">
        <h2 className="settings-group-title">考研倒计时设置</h2>
        <div className="exam-form">
          <div className="exam-form-row">
            <span className="exam-form-label">目标名称</span>
            <input
              type="text"
              className="inline-input text"
              value={draftLabel}
              placeholder="如 2028 考研初试"
              onChange={(e) => setDraftLabel(e.target.value)}
            />
          </div>
          <div className="exam-form-row">
            <span className="exam-form-label">初试日期</span>
            <input
              type="date"
              className="inline-input date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
            />
            <button
              type="button"
              className="text-action primary"
              onClick={() => {
                onSetExamGoal(draftDate, draftLabel);
                showToast('倒计时目标已更新');
              }}
            >
              保存
            </button>
          </div>
        </div>
      </section>

      <section className="settings-group">
        <h2 className="settings-group-title">外观与配色</h2>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">明暗模式</div>
            <div className="settings-row-sub">配合日间通透与夜间微光</div>
          </div>
          <div className="seg-links">
            <button
              type="button"
              className={`seg-link${state.theme === 'light' ? ' active' : ''}`}
              onClick={() => onSetTheme('light')}
            >
              日间通透
            </button>
            <button
              type="button"
              className={`seg-link${state.theme === 'dark' ? ' active' : ''}`}
              onClick={() => onSetTheme('dark')}
            >
              夜间深邃
            </button>
          </div>
        </div>

        <div style={{ padding: '14px 0 6px', borderBottom: '1px solid var(--hairline)' }}>
          <div className="settings-row-label">主题色韵</div>
          <div className="settings-row-sub">7 款双色氛围，切换后全站与液态玻璃 Dock 同步变色</div>
          <div className="palette-grid" role="radiogroup" aria-label="配色风格">
            {PALETTES.map((p) => {
              const active = state.palette === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`palette-card${active ? ' active' : ''}`}
                  onClick={() => {
                    onSetPalette(p.id);
                    showToast(`已切换「${p.name}」`);
                  }}
                >
                  <div
                    className="palette-swatch"
                    style={{
                      background: `linear-gradient(135deg, ${p.colorA} 0%, rgba(255,255,255,0.88) 50%, ${p.colorB} 100%)`,
                    }}
                  >
                    {active && (
                      <span className="palette-check" aria-hidden="true">
                        <Check size={12} strokeWidth={2.8} />
                      </span>
                    )}
                  </div>
                  <div className="palette-card-footer">
                    <div>
                      <div className="palette-name">{p.name}</div>
                      <div className="palette-tag">{p.pairLabel}</div>
                    </div>
                    <span className="palette-dots" aria-hidden="true">
                      <span className="palette-dot" style={{ background: p.colorA }} />
                      <span className="palette-dot" style={{ background: p.colorB }} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="settings-row">
          <div>
            <div className="settings-row-label">正文字号</div>
            <div className="settings-row-sub">讲义与题干同步生效</div>
          </div>
          <div className="seg-links">
            {(
              [
                { id: 'sm', label: '小' },
                { id: 'md', label: '标准' },
                { id: 'lg', label: '大' },
              ] as { id: FontScale; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`seg-link${state.fontScale === f.id ? ' active' : ''}`}
                onClick={() => onSetFontScale(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="settings-group">
        <h2 className="settings-group-title">
          放到手机桌面（免浏览器全屏使用）
        </h2>
        {isStandalone ? (
          <div className="guide-block">
            <p className="guide-title" style={{ color: 'var(--accent-jade)' }}>
              当前已处于桌面独立全屏模式
            </p>
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.7 }}>
              无地址栏、支持离线打开。电脑端推送新资料后，重新打开时顶部会提示刷新同步。
            </div>
          </div>
        ) : (
          <div className="guide-block">
            <p className="guide-title">iPhone（Safari 浏览器）</p>
            <ol className="guide-steps">
              <li>用系统 <strong>Safari</strong> 打开本链接（不要在微信内置浏览器操作）。</li>
              <li>点击底部中央的 <strong>分享</strong> 图标（方框带向上箭头）。</li>
              <li>向下滑动，选择 <strong>「添加到主屏幕」</strong> → 点右上角「添加」。</li>
            </ol>
            <p className="guide-title" style={{ marginTop: 16 }}>
              安卓手机（Chrome / Edge / 系统浏览器）
            </p>
            <ol className="guide-steps">
              <li>用浏览器打开本链接，点击右上角 <strong>菜单（⋮ 或 ≡）</strong>。</li>
              <li>选择 <strong>「安装应用」</strong> 或 <strong>「添加到主屏幕」</strong>。</li>
            </ol>
            <div style={{ fontSize: 12.5, color: 'var(--ink-tertiary)', marginTop: 12, lineHeight: 1.7 }}>
              添加后手机桌面会出现「政治研习」图标，点开即为独立全屏 App 体验，无网址栏且支持离线刷题。
            </div>
          </div>
        )}
      </section>

      <section className="settings-group">
        <h2 className="settings-group-title">学习记录备份</h2>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">导出记录</div>
            <div className="settings-row-sub">保存错题、收藏与个人笔记（JSON）</div>
          </div>
          <button type="button" className="text-action primary" onClick={handleDownloadBackup}>
            导出
          </button>
        </div>

        <div className="settings-row">
          <div>
            <div className="settings-row-label">恢复记录</div>
            <div className="settings-row-sub">从之前导出的备份文件恢复</div>
          </div>
          <button
            type="button"
            className="text-action"
            onClick={() => fileRef.current?.click()}
          >
            导入
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                try {
                  onImport(String(reader.result));
                  showToast('学习记录已恢复');
                } catch {
                  showToast('备份文件格式无效');
                }
              };
              reader.readAsText(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="settings-row">
          <div>
            <div className="settings-row-label">清空本地进度</div>
            <div className="settings-row-sub">仅清除本设备记录，不影响题库</div>
          </div>
          <button
            type="button"
            className="text-action"
            style={{ color: confirmReset ? 'var(--accent-seal)' : 'var(--ink-tertiary)' }}
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                setTimeout(() => setConfirmReset(false), 3500);
                return;
              }
              onReset();
              setConfirmReset(false);
              showToast('已清空本地学习记录');
            }}
          >
            {confirmReset ? '再点确认' : '清空'}
          </button>
        </div>
      </section>

      <section className="settings-group">
        <h2 className="settings-group-title">资料同步与版本</h2>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">最近同步日期</div>
            <div className="settings-row-sub">
              基础过关 {CHECKPOINT_SETS.length} 节 · 讲义 {LECTURE_NOTES.length} 节 · 周测 {QUIZ_SETS.length} 套 · 共 {ALL_QUESTIONS.length} 题
            </div>
          </div>
          <span className="source-tag" style={{ fontSize: 13.5, whiteSpace: 'nowrap', flexShrink: 0 }}>
            {UPDATED_AT}
          </span>
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-row-label">题库版本</div>
            <div className="settings-row-sub">{CONTENT_SUMMARY}</div>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--ink-tertiary)', whiteSpace: 'nowrap', flexShrink: 0 }}>
            {CONTENT_VERSION}
          </span>
        </div>
      </section>

      <footer style={{ fontSize: 12.5, color: 'var(--ink-tertiary)', lineHeight: 1.8 }}>
        <div>更新方式：电脑端放入新资料并推送至 GitHub，手机端打开时会提示刷新。</div>
      </footer>
    </main>
  );
}
