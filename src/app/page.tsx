import { Suspense } from "react";
import { Notice, Reservation } from "@/types";
import { ShuttleApp } from "@/components/ShuttleApp";
import { getCustomerReservations } from "@/lib/unified-store";

// 초기 시뮬레이션 공지사항 데이터 (한국어 / 중국어)
const INITIAL_NOTICE: Notice = {
  id: "NOTICE-01",
  titleKr: "제주공항 셔틀 탑승 장소 및 시간 엄수 안내",
  titleCn: "济州国际机场班车乘车地点与守时守则通知",
  contentKr:
    "제주국제공항 3층 5번 게이트는 공항 단속 구역으로 1분 이상 정차가 엄격히 금지되어 있습니다.\n정시 출발을 위해 출발 예정 시각 5분 전까지 반드시 승차 위치에서 대기해 주시기 바랍니다.",
  contentCn:
    "济州国际机场 3楼 5号门 属于机场特别管控区域，严禁停车超过1分钟。\n为保证准时发车，请务必于预定发车时间前5分钟到达指定乘车点等候。",
  targetScope: "all",
  isPinned: true,
  isEmergency: true,
  createdAt: new Date().toISOString(),
};

export default function Page() {
  // 통합 실시간 저장소에서 당일 예약 목록 불러오기
  const initialReservations: Reservation[] = getCustomerReservations();

  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50 dark:bg-[#111318]" />}>
      <ShuttleApp
        initialNotice={INITIAL_NOTICE}
        initialReservations={initialReservations}
      />
    </Suspense>
  );
}
