"use client";

import { create } from "zustand";
import type {
  Prisma,
  CheckIn,
  RiskSettings,
  CashFlow,
  Strategy,
  Tag,
  DailyLog,
  Review,
} from "@prisma/client";

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: { strategy: true; tags: { include: { tag: true } }; checkIns: true };
}>;
export type CheckInType = CheckIn;
export type RiskSettingsType = RiskSettings;
export type CashFlowType = CashFlow;
export type StrategyType = Strategy;
export type TagType = Tag;
export type DailyLogType = DailyLog;
export type ReviewType = Review;

export interface JournalData {
  trades: TradeWithRelations[];
  settings: RiskSettingsType | null;
  cashFlows: CashFlowType[];
  strategies: StrategyType[];
  tags: TagType[];
  dailyLogs: DailyLogType[];
  reviews: ReviewType[];
}

export type View =
  | "dashboard"
  | "trades"
  | "calculator"
  | "analytics"
  | "risk"
  | "review"
  | "settings";

export interface TradeFormPrefill {
  entry?: number;
  stopLoss?: number;
  takeProfit1?: number;
  takeProfit2?: number;
  takeProfit3?: number;
  direction?: "LONG" | "SHORT";
  quantity?: number;
  leverage?: number;
  riskAmount?: number;
  liqPrice?: number;
}

interface JournalState {
  view: View;
  setView: (v: View) => void;
  data: JournalData | null;
  loading: boolean;
  loaded: boolean;
  refresh: () => Promise<void>;
  detailTradeId: number | null;
  openDetail: (id: number | null) => void;
  tradeFormOpen: boolean;
  editTradeId: number | null; // null = creating new
  prefill: TradeFormPrefill | null;
  openTradeForm: (opts?: { editId?: number; prefill?: TradeFormPrefill }) => void;
  closeTradeForm: () => void;
}

export const useJournal = create<JournalState>((set, get) => ({
  view: "dashboard",
  setView: (v) => set({ view: v }),
  data: null,
  loading: false,
  loaded: false,
  refresh: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const { getJournalData } = await import("@/actions/trade-actions");
      const data = await getJournalData();
      set({ data, loaded: true });
    } finally {
      set({ loading: false });
    }
  },
  detailTradeId: null,
  openDetail: (id) => set({ detailTradeId: id }),
  tradeFormOpen: false,
  editTradeId: null,
  prefill: null,
  openTradeForm: (opts) =>
    set({
      tradeFormOpen: true,
      editTradeId: opts?.editId ?? null,
      prefill: opts?.prefill ?? null,
    }),
  closeTradeForm: () => set({ tradeFormOpen: false, editTradeId: null, prefill: null }),
}));
