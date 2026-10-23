"use client";

import React, { useState, useMemo } from "react";
import {
  Calendar,
  Filter,
  RotateCcw,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
} from "lucide-react";
import { Language, Reservation } from "@/types";
import { I18N } from "@/lib/constants";

interface FareHistoryTabProps {
  lang: Language;
  reservations: Reservation[];
}

type QuickFilterPreset = "all" | "week" | "month";

export function FareHistoryTab({ lang, reservations }: FareHistoryTabProps) {
  const isKr = lang === "KR";
  const t = I18N[lang];

  // 오늘 날짜 계산 유틸
  const getFormattedDate = (date: Date) => {
    return date.toISOString().split("T")[0];
  };

  const todayStr = useMemo(() => getFormattedDate(new Date()), []);

  // 1개월 전 기본 날짜
  const defaultStartDate = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return getFormattedDate(d);
  }, []);

  // 필터 상태: 시작일, 종료일, 빠른 프리셋
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(todayStr);
  const [quickFilter, setQuickFilter] = useState<QuickFilterPreset>("month");

  // 빠른 기간 선택 핸들러
  const handleQuickPreset = (preset: QuickFilterPreset) => {
    setQuickFilter(preset);
    const today = new Date();

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }

    const start = new Date();
    if (preset === "week") {
      start.setDate(today.getDate() - 7);
    } else if (preset === "month") {
      start.setMonth(today.getMonth() - 1);
    }

    setStartDate(getFormattedDate(start));
    setEndDate(getFormattedDate(today));
  };

  // 날짜 수기 입력 시 프리셋 동기화
  const handleStartDateChange = (val: string) => {
    setStartDate(val);
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
  };

  // 기간 필터링된 예약 목록
  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      const depDate = r.departureDate;
      if (startDate && depDate < startDate) return false;
      if (endDate && depDate > endDate) return false;
      return true;
    });
  }, [reservations, startDate, endDate]);

  return (
    <div className="space-y-4 w-full break-keep">
      {/* 
        ========================================================================
        1. 기간 검색 및 퀵 필터 바 (모바일 최적화)
        ========================================================================
      */}
      <div className="p-4 rounded-3xl bg-white dark:bg-[#1E222B] border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3 w-full">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Filter className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isKr ? "기간별 이용 내역 검색" : "按期间查询乘车记录"}</span>
          </span>
          <button
            type="button"
            onClick={() => handleQuickPreset("all")}
            className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 squishy-btn"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isKr ? "초기화" : "重置"}</span>
          </button>
        </div>

        {/* 퀵 필터 3분할 버튼: [최근 1주일 | 최근 1개월 | 전체] */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-200/50 dark:bg-slate-800/50 border border-slate-300/40 dark:border-slate-700/50 w-full">
          <button
            type="button"
            onClick={() => handleQuickPreset("week")}
            className={`min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-bold transition-all squishy-btn ${
              quickFilter === "week"
                ? "bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {isKr ? "최근 1주일" : "最近1周"}
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset("month")}
            className={`min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-bold transition-all squishy-btn ${
              quickFilter === "month"
                ? "bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {isKr ? "최근 1개월" : "最近1月"}
          </button>
          <button
            type="button"
            onClick={() => handleQuickPreset("all")}
            className={`min-h-[38px] py-1.5 px-2 rounded-xl text-xs font-bold transition-all squishy-btn ${
              quickFilter === "all"
                ? "bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700/80"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {isKr ? "전체" : "全部"}
          </button>
        </div>

        {/* 날짜 범위 직접 선택 (시작일 ~ 종료일) */}
        <div className="grid grid-cols-2 gap-2 pt-1 w-full">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span>{isKr ? "시작일" : "开始日"}</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-emerald-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Calendar className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              <span>{isKr ? "종료일" : "结束日"}</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => handleEndDateChange(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* 
        ========================================================================
        2. 모바일 탑승 내역 리스트
        ========================================================================
      */}
      <div className="rounded-3xl bg-white dark:bg-[#1E222B] border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs space-y-3 w-full">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isKr ? "탑승 이용 내역" : "乘车明细"}</span>
          </h4>
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
            {isKr ? `총 ${filteredReservations.length}건` : `共 ${filteredReservations.length}条`}
          </span>
        </div>

        {filteredReservations.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 font-bold space-y-2">
            <p>{t.fareAndHistory.emptyHistory}</p>
            <button
              type="button"
              onClick={() => handleQuickPreset("all")}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-200 squishy-btn"
            >
              {isKr ? "전체 기간 내역 보기" : "查看全部期间记录"}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 w-full">
            {filteredReservations.map((res) => {
              const isCancelled = res.boardingStatus === "cancelled";
              const isBoarded = res.boardingStatus === "boarding_completed";

              return (
                <div
                  key={res.id}
                  className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2.5 w-full break-keep"
                >
                  {/* 좌측: 탑승 일시 및 구간 */}
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                        {res.departureDate} {res.departureTime}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-200/70 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {res.passengerCount}{isKr ? "명" : "人"}
                      </span>
                    </div>
                    <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate">
                      {res.pickupLocation} ➔ {res.dropoffLocation}
                    </div>
                  </div>

                  {/* 우측: 탑승 상태 뱃지 */}
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap ${
                        isCancelled
                          ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200/60"
                          : isBoarded
                          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60"
                          : "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60"
                      }`}
                    >
                      {isCancelled ? (
                        <>
                          <XCircle className="h-3 w-3" />
                          <span>{isKr ? "취소 완료" : "已取消"}</span>
                        </>
                      ) : isBoarded ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{isKr ? "탑승 완료" : "已乘车"}</span>
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3" />
                          <span>{isKr ? "예약 확정" : "已预约"}</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
