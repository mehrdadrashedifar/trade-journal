// Domain constants for the crypto trade journal

export const EMOTIONS = [
  "CALM", "CONFIDENT", "HOPEFUL", "ANXIOUS", "FEARFUL", "FOMO",
  "GREEDY", "EUPHORIC", "ANGRY", "FRUSTRATED", "BORED", "REGRETFUL",
] as const;

export const EMOTION_EMOJI: Record<string, string> = {
  CALM: "😌",
  CONFIDENT: "💪",
  HOPEFUL: "🤞",
  ANXIOUS: "😰",
  FEARFUL: "🥶",
  FOMO: "🔥",
  GREEDY: "🤑",
  EUPHORIC: "🤩",
  ANGRY: "😡",
  FRUSTRATED: "😤",
  BORED: "🥱",
  REGRETFUL: "😔",
};

// Emotions considered "tilt risk" for warnings / analytics
export const TILT_EMOTIONS = ["FOMO", "ANGRY", "GREEDY", "EUPHORIC", "FRUSTRATED", "REGRETFUL"];

export const SITUATIONS = [
  "PRICE_NEAR_SL", "IN_PROFIT", "IN_LOSS", "BIG_NEWS", "SUDDEN_PUMP",
  "SUDDEN_DUMP", "SIDEWAYS", "HIT_TP1", "DRAWDOWN", "LOSING_STREAK", "WINNING_STREAK",
] as const;

export const SITUATION_LABEL: Record<string, string> = {
  PRICE_NEAR_SL: "Price near SL",
  IN_PROFIT: "In profit",
  IN_LOSS: "In loss",
  BIG_NEWS: "Big news",
  SUDDEN_PUMP: "Sudden pump",
  SUDDEN_DUMP: "Sudden dump",
  SIDEWAYS: "Sideways",
  HIT_TP1: "Hit TP1",
  DRAWDOWN: "Account in drawdown",
  LOSING_STREAK: "Losing streak",
  WINNING_STREAK: "Winning streak",
};

export const URGES = ["HOLD", "MOVE_SL", "CLOSE_EARLY", "ADD_SIZE", "REVENGE_TRADE", "NONE"] as const;

export const URGE_LABEL: Record<string, string> = {
  HOLD: "Hold",
  MOVE_SL: "Move SL",
  CLOSE_EARLY: "Close early",
  ADD_SIZE: "Add to position",
  REVENGE_TRADE: "Revenge trade",
  NONE: "Nothing",
};

export const MISTAKES = [
  "FOMO", "MOVED_SL", "EARLY_EXIT", "LATE_EXIT", "OVERSIZED", "REVENGE",
  "NO_SL", "CHASED_ENTRY", "OVERTRADING", "IGNORED_PLAN", "NO_CONFIRMATION",
] as const;

export const MISTAKE_LABEL: Record<string, string> = {
  FOMO: "FOMO entry",
  MOVED_SL: "Moved SL",
  EARLY_EXIT: "Early exit",
  LATE_EXIT: "Late exit",
  OVERSIZED: "Oversized",
  REVENGE: "Revenge trade",
  NO_SL: "No stop loss",
  CHASED_ENTRY: "Chased entry",
  OVERTRADING: "Overtrading",
  IGNORED_PLAN: "Ignored plan",
  NO_CONFIRMATION: "No confirmation",
};

export const TIMEFRAMES = ["1m", "5m", "15m", "30m", "1h", "4h", "1D", "1W"] as const;

export const EXIT_REASONS = ["TP", "SL", "MANUAL", "BREAKEVEN", "TRAILING", "TIMEOUT"] as const;

export const TRADE_STATUSES = ["PLANNED", "OPEN", "CLOSED", "CANCELLED"] as const;

export const DIRECTIONS = ["LONG", "SHORT"] as const;

export const MARKET_TYPES = ["SPOT", "FUTURES"] as const;

export const MARGIN_MODES = ["ISOLATED", "CROSS"] as const;

export const ORDER_TYPES = ["MARKET", "LIMIT"] as const;

export const MARKET_TRENDS = ["UPTREND", "DOWNTREND", "RANGE", "VOLATILE"] as const;

export const TREND_LABEL: Record<string, string> = {
  UPTREND: "Uptrend",
  DOWNTREND: "Downtrend",
  RANGE: "Range",
  VOLATILE: "Volatile",
};

export const DIRECTIONS_FIX = [
  "LONG: buy / upside", "SHORT: sell / downside",
];

export const FIXED_CHECKLIST = [
  "Stop loss is set and placed on the exchange",
  "Risk ≤ my max risk per trade",
  "R:R ≥ my minimum",
  "Setup matches my strategy rules",
  "Higher-timeframe trend checked",
  "No major news in the next hour",
  "I am calm (not FOMO / angry / revenge)",
  "I have not hit my daily loss limit",
];
