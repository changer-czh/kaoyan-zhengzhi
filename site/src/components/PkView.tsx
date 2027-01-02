import { ArrowLeft, Hand, RefreshCw, Settings2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatChineseMD,
  formatShortMD,
  formatWeekRange,
  getMondayDateKey,
  getPartnerSeat,
  getWeekDateKeys,
  shiftDateKey,
  type PkConfig,
  type PkDailyStatRemote,
  type PkRoomState,
  type PkSeat,
} from '../data/pk';
import { getLocalDateKey, type StudyState } from '../store/useStudyStore';

interface PkViewProps {
  state: StudyState;
  room: PkRoomState | null;
  syncing: boolean;
  error: string | null;
  lastSyncedAt: number | null;
  onBack: () => void;
  onSaveConfig: (cfg: PkConfig) => void;
  onLeaveRoom: () => void;
  onSyncNow: (overrideCfg?: PkConfig) => Promise<PkRoomState | null>;
  onRefresh: () => Promise<PkRoomState | null>;
  onNudge: () => Promise<boolean>;
  showToast: (msg: string) => void;
}

type PkTab = 'today' | 'week' | 'history';

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function emptyStat(seat: PkSeat, studyDate: string): PkDailyStatRemote {
  return {
    seat,
    study_date: studyDate,
    questions: 0,
    correct: 0,
    lectures: 0,
    quizzes: 0,
    xp: 0,
  };
}

function getMiniHeatLevel(xp: number): 0 | 1 | 2 | 3 | 4 {
  if (xp <= 0) return 0;
  if (xp <= 8) return 1;
  if (xp <= 20) return 2;
  if (xp <= 40) return 3;
  return 4;
}

export function PkView({
  state,
  room,
  syncing,
  error,
  lastSyncedAt,
  onBack,
  onSaveConfig,
  onLeaveRoom,
  onSyncNow,
  onRefresh,
  onNudge,
  showToast,
}: PkViewProps) {
  const cfg = state.pkConfig;
  const [tab, setTab] = useState<PkTab>('today');
  const [editing, setEditing] = useState(!cfg);
  const [selectedDayOffset, setSelectedDayOffset] = useState<number | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const [roomCode, setRoomCode] = useState(cfg?.roomCode ?? '');
  const [seat, setSeat] = useState<PkSeat>(cfg?.seat ?? 'A');
  const [nickname, setNickname] = useState(cfg?.nickname ?? '');
  const [badge, setBadge] = useState(cfg?.badge ?? '');

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const thisMonday = useMemo(() => getMondayDateKey(), []);
  const weekKeys = useMemo(() => getWeekDateKeys(thisMonday), [thisMonday]);

  const mySeat: PkSeat = cfg?.seat ?? 'A';
  const partnerSeat: PkSeat = getPartnerSeat(mySeat);

  const membersBySeat = useMemo(() => {
    const map: Partial<Record<PkSeat, NonNullable<PkRoomState['members']>[number]>> = {};
    for (const m of room?.members ?? []) {
      map[m.seat] = m;
    }
    return map;
  }, [room]);

  const myMember = membersBySeat[mySeat];
  const partnerMember = membersBySeat[partnerSeat];

  const statsMap = useMemo(() => {
    const map = new Map<string, PkDailyStatRemote>();
    // Merge remote stats
    for (const s of room?.daily_stats ?? []) {
      map.set(`${s.seat}:${s.study_date}`, s);
    }
    // Always overlay local live data for "me" so updates feel instant before network roundtrip
    if (cfg) {
      for (const [dateKey, entry] of Object.entries(state.dailyActivity)) {
        map.set(`${cfg.seat}:${dateKey}`, {
          seat: cfg.seat,
          study_date: dateKey,
          questions: entry.questions ?? 0,
          correct: entry.correct ?? 0,
          lectures: entry.lectures ?? 0,
          quizzes: entry.quizzes ?? 0,
          xp: entry.xp ?? 0,
        });
      }
    }
    return map;
  }, [room, cfg, state.dailyActivity]);

  const getStat = (s: PkSeat, dateKey: string): PkDailyStatRemote =>
    statsMap.get(`${s}:${dateKey}`) ?? emptyStat(s, dateKey);

  const myToday = getStat(mySeat, todayKey);
  const partnerToday = getStat(partnerSeat, todayKey);

  const weekSummary = useMemo(() => {
    const sumSeat = (s: PkSeat) => {
      let xp = 0;
      let questions = 0;
      let correct = 0;
      let lectures = 0;
      let quizzes = 0;
      let activeDays = 0;
      for (const k of weekKeys) {
        const st = getStat(s, k);
        xp += st.xp;
        questions += st.questions;
        correct += st.correct;
        lectures += st.lectures;
        quizzes += st.quizzes;
        if (st.xp > 0 || st.questions > 0 || st.lectures > 0) activeDays += 1;
      }
      return { xp, questions, correct, lectures, quizzes, activeDays };
    };
    return { me: sumSeat(mySeat), partner: sumSeat(partnerSeat) };
  }, [weekKeys, statsMap, mySeat, partnerSeat]);

  const historyWeeks = useMemo(() => {
    const list = [];
    for (let i = 0; i < 6; i++) {
      const monday = shiftDateKey(thisMonday, -i * 7);
      const keys = getWeekDateKeys(monday);
      let myXp = 0;
      let partnerXp = 0;
      for (const k of keys) {
        myXp += getStat(mySeat, k).xp;
        partnerXp += getStat(partnerSeat, k).xp;
      }
      list.push({
        monday,
        rangeLabel: formatWeekRange(monday),
        isCurrent: i === 0,
        myXp,
        partnerXp,
        winner:
          myXp === partnerXp
            ? 'tie'
            : myXp > partnerXp
            ? 'me'
            : 'partner',
      });
    }
    return list;
  }, [thisMonday, statsMap, mySeat, partnerSeat]);

  const recordStats = useMemo(() => {
    let myWins = 0;
    let partnerWins = 0;
    let ties = 0;
    for (const w of historyWeeks) {
      if (w.isCurrent) continue;
      if (w.myXp === 0 && w.partnerXp === 0) continue;
      if (w.winner === 'me') myWins += 1;
      else if (w.winner === 'partner') partnerWins += 1;
      else ties += 1;
    }
    return { myWins, partnerWins, ties };
  }, [historyWeeks]);

  const last28Keys = useMemo(() => {
    const out: string[] = [];
    for (let i = 27; i >= 0; i--) {
      out.push(shiftDateKey(todayKey, -i));
    }
    return out;
  }, [todayKey]);

  const handleSave = async () => {
    const trimmedCode = roomCode.trim();
    const trimmedNick = nickname.trim();
    if (trimmedCode.length < 4 || trimmedCode.length > 32) {
      showToast('小队暗号需为 4–32 位字符');
      return;
    }
    if (!trimmedNick) {
      showToast('请先填一个 1–16 字的昵称');
      return;
    }
    const nextCfg: PkConfig = {
      roomCode: trimmedCode,
      seat,
      nickname: trimmedNick.slice(0, 16),
      badge: (badge.trim() || trimmedNick.slice(0, 1)).slice(0, 2),
    };
    onSaveConfig(nextCfg);
    setEditing(false);
    const res = await onSyncNow(nextCfg);
    if (res) {
      showToast('已加入双人小队并同步');
    }
  };

  const myName = cfg?.nickname || myMember?.nickname || '我';
  const myBadge = cfg?.badge || myMember?.badge || myName.slice(0, 1);
  const partnerName = partnerMember?.nickname || '搭子';
  const partnerBadge = partnerMember?.badge || '友';

  const heroMyScore = tab === 'week' ? weekSummary.me.xp : myToday.xp;
  const heroPartnerScore = tab === 'week' ? weekSummary.partner.xp : partnerToday.xp;
  const heroTotal = heroMyScore + heroPartnerScore;
  const myRatio = heroTotal > 0 ? Math.max(8, Math.min(92, (heroMyScore / heroTotal) * 100)) : 50;
  const scoreDiff = heroMyScore - heroPartnerScore;

  const maxWeekDayXp = Math.max(
    10,
    ...weekKeys.map((k) => Math.max(getStat(mySeat, k).xp, getStat(partnerSeat, k).xp))
  );

  const selectedWeekKey =
    selectedDayOffset !== null ? weekKeys[selectedDayOffset] : todayKey;
  const selectedMyDay = getStat(mySeat, selectedWeekKey);
  const selectedPartnerDay = getStat(partnerSeat, selectedWeekKey);

  const myTodayAcc =
    myToday.questions > 0 ? Math.round((myToday.correct / myToday.questions) * 100) : 0;
  const partnerTodayAcc =
    partnerToday.questions > 0
      ? Math.round((partnerToday.correct / partnerToday.questions) * 100)
      : 0;

  const syncedTimeLabel = lastSyncedAt
    ? `${new Date(lastSyncedAt).getHours().toString().padStart(2, '0')}:${new Date(
        lastSyncedAt
      )
        .getMinutes()
        .toString()
        .padStart(2, '0')}`
    : null;

  return (
    <div className="reader-page">
      <div className="sticky-topbar">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">
          <ArrowLeft size={19} />
          <span>返回</span>
        </button>
        <div className="topbar-title">双人 PK 榜</div>
        <div className="topbar-actions">
          {cfg && !editing && (
            <>
              <button
                type="button"
                className="icon-btn"
                onClick={async () => {
                  const res = await onRefresh();
                  if (res) showToast('已同步最新战况');
                }}
                disabled={syncing}
                aria-label="刷新战况"
              >
                <RefreshCw size={16} className={syncing ? 'spin' : ''} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setRoomCode(cfg.roomCode);
                  setSeat(cfg.seat);
                  setNickname(cfg.nickname);
                  setBadge(cfg.badge);
                  setEditing(true);
                }}
                aria-label="小队设置"
              >
                <Settings2 size={17} />
              </button>
            </>
          )}
        </div>
      </div>

      {editing || !cfg ? (
        <section className="pk-card" style={{ marginTop: 8 }}>
          <div className="eyebrow">双人并肩 · 免费云端实时同步</div>
          <h1 className="pk-setup-title">
            {cfg ? '编辑小队信息' : '开启双人 PK 小队'}
          </h1>
          <p className="pk-setup-desc">
            你和朋友约好同一个「小队暗号」，一人选 <strong>席位 A</strong>、一人选{' '}
            <strong>席位 B</strong>，刷题、读讲义、做周测后自动实时同步排名。
          </p>

          <div className="exam-form">
            <div className="exam-form-row">
              <span className="exam-form-label">小队暗号</span>
              <input
                type="text"
                className="inline-input text"
                placeholder="如 ky2028（4–32 位）"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
              />
            </div>

            <div className="exam-form-row">
              <span className="exam-form-label">我的席位</span>
              <div className="seg-links" style={{ flex: 1 }}>
                {(['A', 'B'] as PkSeat[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    style={{ flex: 1 }}
                    className={`seg-link${seat === s ? ' active' : ''}`}
                    onClick={() => setSeat(s)}
                  >
                    席位 {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="exam-form-row">
              <span className="exam-form-label">我的昵称</span>
              <input
                type="text"
                className="inline-input text"
                placeholder="2–6 字昵称"
                maxLength={16}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>

            <div className="exam-form-row">
              <span className="exam-form-label">印章字</span>
              <input
                type="text"
                className="inline-input text"
                placeholder="选填，默认取昵称首字"
                maxLength={2}
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 18, alignItems: 'center' }}>
            <button type="button" className="btn-seal" onClick={handleSave} disabled={syncing}>
              {syncing ? '正在同步…' : cfg ? '保存并同步' : '加入小队并同步'}
            </button>
            {cfg && (
              <button
                type="button"
                className="btn-subtle"
                onClick={() => setEditing(false)}
              >
                取消
              </button>
            )}
          </div>

          {cfg && (
            <div style={{ marginTop: 22, paddingTop: 14, borderTop: '1px solid var(--hairline)' }}>
              <button
                type="button"
                className="text-action"
                style={{ color: confirmLeave ? 'var(--feedback-wrong)' : 'var(--ink-tertiary)' }}
                onClick={() => {
                  if (!confirmLeave) {
                    setConfirmLeave(true);
                    setTimeout(() => setConfirmLeave(false), 3500);
                    return;
                  }
                  onLeaveRoom();
                  setConfirmLeave(false);
                  setRoomCode('');
                  showToast('已退出双人小队（本地记录保留）');
                }}
              >
                {confirmLeave ? '再点一次确认退出小队' : '退出当前小队'}
              </button>
            </div>
          )}
        </section>
      ) : (
        <>
          <div className="tab-strip" role="tablist" aria-label="PK 榜单切换" style={{ marginBottom: 18 }}>
            {(
              [
                { id: 'today', label: '今日榜' },
                { id: 'week', label: '本周榜' },
                { id: 'history', label: '历史周战绩' },
              ] as { id: PkTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`tab-btn${tab === t.id ? ' active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="pk-error-note">
              同步提示：{error}（不影响本地刷题，联网后自动补同步）
            </div>
          )}

          {/* Hero Tug-of-War Card */}
          <section className="pk-card">
            <div className="pk-hero-meta">
              <span>
                {tab === 'week'
                  ? `本周 ${formatWeekRange(thisMonday)}`
                  : tab === 'history'
                  ? '历史结算总览'
                  : `今日 ${formatChineseMD(todayKey)}`}
              </span>
              <span>
                {syncing
                  ? '同步中…'
                  : syncedTimeLabel
                  ? `${syncedTimeLabel} 已同步`
                  : '等待同步'}
              </span>
            </div>

            {tab !== 'history' ? (
              <>
                <div className="pk-duel-row">
                  <div className="pk-side">
                    <div className="pk-seal me">{myBadge}</div>
                    <div className="pk-name">{myName}</div>
                    <div className="pk-score me">{heroMyScore}</div>
                    <div className="pk-score-sub">研习分</div>
                  </div>

                  <div className="pk-center">
                    <div className="pk-vs">VS</div>
                    <div className="pk-lead-text">
                      {!partnerMember
                        ? '待搭子加入'
                        : scoreDiff > 0
                        ? `领先 ${scoreDiff}`
                        : scoreDiff < 0
                        ? `落后 ${Math.abs(scoreDiff)}`
                        : '势均力敌'}
                    </div>
                  </div>

                  <div className="pk-side">
                    <div className={`pk-seal partner${partnerMember ? '' : ' waiting'}`}>
                      {partnerMember ? partnerBadge : '?'}
                    </div>
                    <div className="pk-name">{partnerMember ? partnerName : '等待加入'}</div>
                    <div className="pk-score partner">{heroPartnerScore}</div>
                    <div className="pk-score-sub">
                      {partnerMember ? '研习分' : `席位 ${partnerSeat}`}
                    </div>
                  </div>
                </div>

                <div className="pk-tug-track" aria-hidden="true">
                  <div className="pk-tug-me" style={{ width: `${myRatio}%` }} />
                </div>

                <div className="pk-card-foot">
                  <span>
                    {partnerMember
                      ? `搭子已连续坚持 ${partnerMember.streak} 天`
                      : `让搭子输入暗号「${cfg.roomCode}」并选席位 ${partnerSeat}`}
                  </span>
                  {partnerMember && (
                    <button
                      type="button"
                      className="pk-nudge-btn"
                      disabled={syncing}
                      onClick={async () => {
                        const ok = await onNudge();
                        showToast(ok ? `已轻拍「${partnerName}」` : '发送失败，请稍后重试');
                      }}
                    >
                      <Hand size={13} />
                      <span>轻拍催学</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="pk-history-hero">
                <div className="pk-side">
                  <div className="pk-seal me">{myBadge}</div>
                  <div className="pk-name">{myName}</div>
                  <div className="pk-score me">{recordStats.myWins}</div>
                  <div className="pk-score-sub">周胜场</div>
                </div>
                <div className="pk-center">
                  <div className="pk-vs">平局 {recordStats.ties}</div>
                  <div className="pk-lead-text">近 5 个已结算周</div>
                </div>
                <div className="pk-side">
                  <div className={`pk-seal partner${partnerMember ? '' : ' waiting'}`}>
                    {partnerMember ? partnerBadge : '?'}
                  </div>
                  <div className="pk-name">{partnerMember ? partnerName : '等待加入'}</div>
                  <div className="pk-score partner">{recordStats.partnerWins}</div>
                  <div className="pk-score-sub">周胜场</div>
                </div>
              </div>
            )}
          </section>

          {tab === 'today' && (
            <>
              <section className="pk-card">
                <h2 className="pk-section-title">今日细项对比</h2>
                <CompareBar
                  label="今日刷题"
                  meVal={myToday.questions}
                  partnerVal={partnerToday.questions}
                  unit="题"
                />
                <CompareBar
                  label="今日正确率"
                  meVal={myTodayAcc}
                  partnerVal={partnerTodayAcc}
                  unit="%"
                  fixedMax={100}
                />
                <CompareBar
                  label="今日讲义"
                  meVal={myToday.lectures}
                  partnerVal={partnerToday.lectures}
                  unit="节"
                />
                <CompareBar
                  label="今日周测"
                  meVal={myToday.quizzes}
                  partnerVal={partnerToday.quizzes}
                  unit="套"
                />
              </section>

              <section className="pk-rules">
                计分规则（当日同题不重复刷分）：答对 <strong>+3</strong> · 答错{' '}
                <strong>+1</strong> · 研读讲义 <strong>+5/节</strong> · 周测模拟{' '}
                <strong>+15/套</strong>（≥80% 再加 <strong>+5</strong>）
              </section>
            </>
          )}

          {tab === 'week' && (
            <>
              <section className="pk-card">
                <div className="section-head" style={{ marginBottom: 14 }}>
                  <h2 className="pk-section-title" style={{ margin: 0 }}>
                    本周 7 日趋势
                  </h2>
                  <span className="section-hint">点击查看当日明细</span>
                </div>
                <div className="pk-bars-grid">
                  {weekKeys.map((k, idx) => {
                    const meXp = getStat(mySeat, k).xp;
                    const pXp = getStat(partnerSeat, k).xp;
                    const isSelected = k === selectedWeekKey;
                    return (
                      <button
                        key={k}
                        type="button"
                        className={`pk-bar-day${isSelected ? ' selected' : ''}`}
                        onClick={() => setSelectedDayOffset(idx)}
                      >
                        <div className="pk-bar-pair">
                          <span
                            className="pk-bar me"
                            style={{ height: `${Math.max(meXp > 0 ? 6 : 2, (meXp / maxWeekDayXp) * 100)}%` }}
                          />
                          <span
                            className="pk-bar partner"
                            style={{ height: `${Math.max(pXp > 0 ? 6 : 2, (pXp / maxWeekDayXp) * 100)}%` }}
                          />
                        </div>
                        <span className={`pk-bar-label${k === todayKey ? ' today' : ''}`}>
                          {WEEKDAY_LABELS[idx]}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="pk-day-detail">
                  <span>{formatChineseMD(selectedWeekKey)}</span>
                  <span>
                    {myName} <strong>{selectedMyDay.xp}</strong> 分（{selectedMyDay.questions}题）
                    {' · '}
                    {partnerMember ? partnerName : '搭子'} <strong>{selectedPartnerDay.xp}</strong> 分（{selectedPartnerDay.questions}题）
                  </span>
                </div>
              </section>

              <section className="pk-card">
                <h2 className="pk-section-title">本周细项</h2>
                <CompareBar
                  label="本周活跃"
                  meVal={weekSummary.me.activeDays}
                  partnerVal={weekSummary.partner.activeDays}
                  unit="天"
                  fixedMax={7}
                />
                <CompareBar
                  label="本周刷题"
                  meVal={weekSummary.me.questions}
                  partnerVal={weekSummary.partner.questions}
                  unit="题"
                />
                <CompareBar
                  label="本周讲义"
                  meVal={weekSummary.me.lectures}
                  partnerVal={weekSummary.partner.lectures}
                  unit="节"
                />
              </section>

              <section className="pk-card">
                <div className="section-head" style={{ marginBottom: 12 }}>
                  <h2 className="pk-section-title" style={{ margin: 0 }}>
                    近 4 周并排坚持
                  </h2>
                  <span className="section-hint">28 天活跃轨迹</span>
                </div>
                <div className="pk-mini-heat-row">
                  <span className="pk-mini-name">{myName}</span>
                  <div className="pk-mini-grid">
                    {last28Keys.map((k) => (
                      <span
                        key={k}
                        className={`pk-mini-cell me lvl-${getMiniHeatLevel(getStat(mySeat, k).xp)}`}
                        title={`${formatShortMD(k)}: ${getStat(mySeat, k).xp} 分`}
                      />
                    ))}
                  </div>
                </div>
                <div className="pk-mini-heat-row" style={{ marginTop: 10 }}>
                  <span className="pk-mini-name">{partnerMember ? partnerName : '搭子'}</span>
                  <div className="pk-mini-grid">
                    {last28Keys.map((k) => (
                      <span
                        key={k}
                        className={`pk-mini-cell partner lvl-${getMiniHeatLevel(getStat(partnerSeat, k).xp)}`}
                        title={`${formatShortMD(k)}: ${getStat(partnerSeat, k).xp} 分`}
                      />
                    ))}
                  </div>
                </div>
              </section>
            </>
          )}

          {tab === 'history' && (
            <section className="pk-card">
              <h2 className="pk-section-title">每周战绩明细</h2>
              <div className="toc-list" style={{ marginBottom: 0 }}>
                {historyWeeks.map((w) => (
                  <div key={w.monday} className="toc-row">
                    <div className="toc-main">
                      <div className="toc-title" style={{ fontSize: 15 }}>
                        {w.rangeLabel}
                        {w.isCurrent && (
                          <span style={{ fontSize: 11.5, color: 'var(--accent-seal)', marginLeft: 8 }}>
                            进行中
                          </span>
                        )}
                      </div>
                      <div className="toc-sub">
                        <span>
                          {myName} {w.myXp} 分
                        </span>
                        <span>vs</span>
                        <span>
                          {partnerMember ? partnerName : '搭子'} {w.partnerXp} 分
                        </span>
                      </div>
                    </div>
                    <div className="toc-actions">
                      <span
                        className={`text-action${
                          w.winner === 'me'
                            ? ' primary'
                            : w.winner === 'partner'
                            ? ''
                            : ''
                        }`}
                        style={{
                          color:
                            w.myXp === 0 && w.partnerXp === 0
                              ? 'var(--ink-tertiary)'
                              : w.winner === 'me'
                              ? 'var(--accent-seal)'
                              : w.winner === 'partner'
                              ? 'var(--accent-jade)'
                              : 'var(--ink-secondary)',
                          fontWeight: 600,
                        }}
                      >
                        {w.myXp === 0 && w.partnerXp === 0
                          ? '未开赛'
                          : w.winner === 'me'
                          ? `${myName} 胜`
                          : w.winner === 'partner'
                          ? `${partnerMember ? partnerName : '搭子'} 胜`
                          : '平局'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function CompareBar({
  label,
  meVal,
  partnerVal,
  unit,
  fixedMax,
}: {
  label: string;
  meVal: number;
  partnerVal: number;
  unit: string;
  fixedMax?: number;
}) {
  const max = fixedMax ?? Math.max(1, meVal, partnerVal);
  const mePct = Math.min(100, (meVal / max) * 100);
  const partnerPct = Math.min(100, (partnerVal / max) * 100);

  return (
    <div className="pk-compare-item">
      <div className="pk-compare-head">
        <span className="pk-val me">
          {meVal}
          {unit}
        </span>
        <span className="pk-compare-label">{label}</span>
        <span className="pk-val partner">
          {partnerVal}
          {unit}
        </span>
      </div>
      <div className="pk-compare-track">
        <div className="pk-half left">
          <div className="pk-fill me" style={{ width: `${mePct}%` }} />
        </div>
        <div className="pk-half right">
          <div className="pk-fill partner" style={{ width: `${partnerPct}%` }} />
        </div>
      </div>
    </div>
  );
}
