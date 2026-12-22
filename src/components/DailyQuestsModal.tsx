import React from 'react';
import {
  ALL_QUESTS,
  DailyQuestsState,
  DIFFICULTY_META,
  QUEST_MAP,
  QuestDef,
} from '../game/quests';
import { Check, Coins, ScrollText, X } from 'lucide-react';

interface DailyQuestsModalProps {
  questsState: DailyQuestsState;
  onClaimQuest: (quest: QuestDef) => void;
  onClose: () => void;
}

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  questsState,
  onClaimQuest,
  onClose,
}) => {
  const activeQuests = questsState.questIds
    .map((id) => QUEST_MAP.get(id))
    .filter((q): q is QuestDef => Boolean(q));

  const claimedCount = activeQuests.filter((q) => questsState.claimed[q.id]).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="quests-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} title="Закрыть">
          <X size={18} />
        </button>

        <div className="quests-head">
          <span className="menu-era-pill">ЕЖЕДНЕВНЫЕ МИССИИ · 5 НА СЕГОДНЯ</span>
          <h2>
            <ScrollText size={22} style={{ verticalAlign: '-4px', marginRight: 7 }} />
            ЗАДАНИЯ НИНДЗЯ
          </h2>
          <p className="quests-sub">
            Выполнено: <strong>{claimedCount} / 5</strong> · База из {ALL_QUESTS.length} миссий
            (обновляются каждый день!)
          </p>
        </div>

        <div className="quests-list">
          {activeQuests.map((q) => {
            const diff = DIFFICULTY_META[q.difficulty];
            const cur = Math.min(q.target, questsState.progress[q.id] ?? 0);
            const isDone = cur >= q.target;
            const isClaimed = Boolean(questsState.claimed[q.id]);
            const pct = Math.round((cur / q.target) * 100);

            return (
              <div
                key={q.id}
                className={`quest-card diff-${q.difficulty} ${
                  isClaimed ? 'is-claimed' : isDone ? 'is-ready' : ''
                }`}
              >
                <div className="qc-main">
                  <div className="qc-top">
                    <span
                      className="qc-diff-pill"
                      style={{
                        color: diff.color,
                        background: diff.bg,
                        borderColor: diff.color,
                      }}
                    >
                      {diff.label}
                    </span>
                    <strong className="qc-title">{q.title}</strong>
                  </div>
                  <p className="qc-desc">{q.desc}</p>
                  <div className="qc-bar-row">
                    <div className="rank-bar-track qc-track">
                      <div
                        className="rank-bar-fill"
                        style={{ width: `${pct}%`, background: diff.color }}
                      />
                    </div>
                    <span className="qc-count">
                      {cur} / {q.target}
                    </span>
                  </div>
                </div>

                <div className="qc-action">
                  {isClaimed ? (
                    <span className="qc-done-tag">
                      <Check size={14} /> Забрано
                    </span>
                  ) : isDone ? (
                    <button
                      className="primary-btn compact-btn qc-claim-btn"
                      onClick={() => onClaimQuest(q)}
                    >
                      <Coins size={13} /> +{q.reward}
                    </button>
                  ) : (
                    <div className="qc-reward-preview">
                      <Coins size={13} /> +{q.reward}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
