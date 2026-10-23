// ============================================================================
// 아덴힐 스마트 셔틀 - 통합 실시간 데이터 저장소 (Unified Realtime Store)
// 관리자앱, 기사앱, 고객용앱 간 100% 실시간 데이터 호환 및 동기화 엔진
// ============================================================================

import { Reservation, VehicleType } from "@/types";
import {
  OperationReservationItem,
  DailyOperationData,
  OperationRoundSummary,
  CustomRoundConfig,
  DriverDailySafetyCheck,
} from "@/app/actions/admin-operations";
import { DriverPassengerItem } from "@/components/driver/PassengerBoardingList";
import { getSupabaseServerClient } from "@/lib/supabase";

// ----------------------------------------------------------------------------
// 1. 회차 기본 시간표 정의 (양방향)
// ----------------------------------------------------------------------------
export const OUTBOUND_ROUNDS = [
  { round: 1, time: "08:10", defaultVehicle: "carnival" as const },
  { round: 2, time: "10:30", defaultVehicle: "county" as const },
  { round: 3, time: "12:30", defaultVehicle: "carnival" as const },
  { round: 4, time: "15:00", defaultVehicle: "county" as const },
  { round: 5, time: "18:20", defaultVehicle: "carnival" as const },
  { round: 6, time: "20:00", defaultVehicle: "carnival" as const },
];

export const INBOUND_ROUNDS = [
  { round: 1, time: "09:30", defaultVehicle: "carnival" as const },
  { round: 2, time: "11:30", defaultVehicle: "county" as const },
  { round: 3, time: "13:30", defaultVehicle: "carnival" as const },
  { round: 4, time: "16:20", defaultVehicle: "county" as const },
  { round: 5, time: "19:10", defaultVehicle: "carnival" as const },
  { round: 6, time: "21:10", defaultVehicle: "carnival" as const },
];

// ----------------------------------------------------------------------------
// 2. 시간과 노선으로 회차(Round) 번호 및 방향 판별 유틸리티
// ----------------------------------------------------------------------------
export function detectRoundAndDirection(
  time: string,
  pickup: string,
  dropoff: string
): { roundNumber: number; direction: "outbound" | "inbound" } {
  // 공항/신제주 출발이면 inbound(공항발 -> 아덴힐행)
  const isInboundByLocation =
    pickup.includes("공항") ||
    pickup.includes("机场") ||
    pickup.includes("이마트") ||
    pickup.includes("신제주");

  const isOutboundByLocation =
    dropoff.includes("공항") ||
    dropoff.includes("机场") ||
    dropoff.includes("이마트") ||
    dropoff.includes("신제주");

  let direction: "outbound" | "inbound" = "outbound";
  if (isInboundByLocation) {
    direction = "inbound";
  } else if (isOutboundByLocation) {
    direction = "outbound";
  }

  // 시간에 따른 회차 매칭
  const targetRounds = direction === "outbound" ? OUTBOUND_ROUNDS : INBOUND_ROUNDS;
  const matched = targetRounds.find((r) => r.time === time);
  if (matched) {
    return { roundNumber: matched.round, direction };
  }

  // 시간 근접치 탐색
  const cleanTime = time.replace(":", "");
  let closestRound = 1;
  let minDiff = 999999;
  targetRounds.forEach((r) => {
    const diff = Math.abs(parseInt(cleanTime, 10) - parseInt(r.time.replace(":", ""), 10));
    if (diff < minDiff) {
      minDiff = diff;
      closestRound = r.round;
    }
  });

  return { roundNumber: closestRound, direction };
}

// ----------------------------------------------------------------------------
// 3. 실시간 운행 상태 모델
// ----------------------------------------------------------------------------
export interface LiveTripStatus {
  direction: "outbound" | "inbound";
  roundNumber: number;
  stage:
    | "READY_DEPART"
    | "DEPART_RESORT"
    | "DEPART_AIRPORT"
    | "ARRIVE_EMART"
    | "ARRIVE_AIRPORT"
    | "ARRIVE_RESORT";
  statusText: string;
  vehicleNumber: string;
  driverName: string;
  updatedAt: string;
  progressPercent: number; // 0 ~ 100
}

// 전역 싱글톤 실시간 운행 상태
let GLOBAL_LIVE_TRIP: LiveTripStatus = {
  direction: "outbound",
  roundNumber: 1,
  stage: "READY_DEPART",
  statusText: "아덴힐발 1회차 | 출발 준비 (승차 대기 중)",
  vehicleNumber: "제주 70가 1142 (카니발)",
  driverName: "김철수 기사님",
  updatedAt: new Date().toISOString(),
  progressPercent: 15,
};

// ----------------------------------------------------------------------------
// 4. 전역 싱글톤 통합 예약 저장소 (중앙 데이터베이스)
// ----------------------------------------------------------------------------
const todayString = new Date().toISOString().slice(0, 10);

let UNIFIED_RESERVATIONS: OperationReservationItem[] = [
  // 오늘 1회차 하행 (08:10 아덴힐 -> 공항)
  {
    id: "RSV-AH101",
    date: todayString,
    direction: "outbound",
    roundNumber: 1,
    timeText: "08:10",
    pickupLocation: "112동 앞",
    dropoffLocation: "제주국제공항 3층 5번 게이트",
    passengerName: "김민수 (112동)",
    phone: "010-3321-9988",
    passengerCount: 2,
    paymentStatus: "paid",
    boardedStatus: "waiting",
    notes: "골프백 2개 지참",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "RSV-AH102",
    date: todayString,
    direction: "outbound",
    roundNumber: 1,
    timeText: "08:10",
    pickupLocation: "135동 앞",
    dropoffLocation: "제주국제공항 3층 5번 게이트",
    passengerName: "박지영 (135동)",
    phone: "010-8877-2233",
    passengerCount: 3,
    paymentStatus: "paid",
    boardedStatus: "waiting",
    notes: "정시 출발 요청",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  // 오늘 1회차 상행 (09:30 공항 -> 아덴힐)
  {
    id: "RSV-AH104",
    date: todayString,
    direction: "inbound",
    roundNumber: 1,
    timeText: "09:30",
    pickupLocation: "제주공항 3층 5번 게이트",
    dropoffLocation: "105동 앞",
    passengerName: "왕웨이 (105동)",
    phone: "010-9988-7766",
    passengerCount: 2,
    paymentStatus: "unpaid",
    boardedStatus: "waiting",
    notes: "제주항공 7C124편 도착",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  // 오늘 2회차 하행 (10:30 아덴힐 -> 공항/이마트)
  {
    id: "RSV-AH201",
    date: todayString,
    direction: "outbound",
    roundNumber: 2,
    timeText: "10:30",
    pickupLocation: "164동 앞",
    dropoffLocation: "신제주 이마트 앞",
    passengerName: "최원석 (164동)",
    phone: "010-4411-2299",
    passengerCount: 4,
    paymentStatus: "unpaid",
    boardedStatus: "waiting",
    notes: "유아 카시트 동반",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  // 오늘 2회차 상행 (11:30 공항 -> 아덴힐)
  {
    id: "RSV-AH203",
    date: todayString,
    direction: "inbound",
    roundNumber: 2,
    timeText: "11:30",
    pickupLocation: "제주공항 3층 5번 게이트",
    dropoffLocation: "115동 앞",
    passengerName: "장미란 (115동)",
    phone: "010-3399-8811",
    passengerCount: 3,
    paymentStatus: "paid",
    boardedStatus: "waiting",
    notes: "대한항공 KE1205편 도착",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  // 오늘 3회차 하행 (12:30)
  {
    id: "RSV-AH301",
    date: todayString,
    direction: "outbound",
    roundNumber: 3,
    timeText: "12:30",
    pickupLocation: "156동 앞",
    dropoffLocation: "제주국제공항 3층 5번 게이트",
    passengerName: "정수진 (156동)",
    phone: "010-7711-3344",
    passengerCount: 2,
    paymentStatus: "paid",
    boardedStatus: "waiting",
    notes: "체크아웃 승객",
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// ----------------------------------------------------------------------------
// 5. 상호 변환 어댑터 (Model Transformers)
// ----------------------------------------------------------------------------

/**
 * 관리자 OperationReservationItem -> 고객 Reservation 모델로 변환
 */
export function toCustomerReservation(item: OperationReservationItem): Reservation {
  const vehicleType: VehicleType = item.passengerCount <= 5 ? "carnival" : "county";
  const vehicleNumber =
    vehicleType === "carnival" ? "제주 70가 1142 (카니발)" : "제주 72바 5501 (카운티)";
  const fareAmount = item.passengerCount * 5000;

  return {
    id: item.id,
    passengerName: item.passengerName,
    phone: item.phone,
    pickupLocation: item.pickupLocation,
    dropoffLocation: item.dropoffLocation,
    departureDate: item.date,
    departureTime: item.timeText,
    passengerCount: item.passengerCount,
    vehicleType,
    vehicleNumber,
    fareAmount,
    paymentStatus: item.paymentStatus,
    boardingStatus:
      !item.isActive
        ? "cancelled"
        : item.boardedStatus === "boarded"
        ? "boarding_completed"
        : "pending",
    is_active: item.isActive,
    createdAt: item.createdAt,
  };
}

/**
 * 고객 Reservation -> 관리자 OperationReservationItem 변환
 */
export function toOperationReservation(r: Reservation): OperationReservationItem {
  const { roundNumber, direction } = detectRoundAndDirection(
    r.departureTime,
    r.pickupLocation,
    r.dropoffLocation
  );

  return {
    id: r.id,
    date: r.departureDate,
    direction,
    roundNumber,
    timeText: r.departureTime,
    pickupLocation: r.pickupLocation,
    dropoffLocation: r.dropoffLocation,
    passengerName: r.passengerName,
    phone: r.phone,
    passengerCount: r.passengerCount,
    paymentStatus: r.paymentStatus === "paid" ? "paid" : "unpaid",
    boardedStatus: r.boardingStatus === "boarding_completed" ? "boarded" : "waiting",
    notes: "",
    isActive: r.boardingStatus !== "cancelled" && r.is_active !== false,
    createdAt: r.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 관리자 OperationReservationItem -> 기사용 DriverPassengerItem 변환
 */
export function toDriverPassengerItem(item: OperationReservationItem): DriverPassengerItem {
  return {
    id: item.id,
    round: item.roundNumber,
    direction: item.direction,
    passengerName: item.passengerName,
    phone: item.phone,
    pickupLocation: item.pickupLocation,
    dropoffLocation: item.dropoffLocation,
    passengerCount: item.passengerCount,
    status: item.boardedStatus === "boarded" ? "boarding_completed" : "pending",
    memo: item.notes,
  };
}

// ----------------------------------------------------------------------------
// 6. 데이터베이스 및 저장소 접근 함수들 (Unified Store Methods)
// ----------------------------------------------------------------------------

export function getUnifiedReservations(): OperationReservationItem[] {
  return [...UNIFIED_RESERVATIONS];
}

/**
 * 날짜별 활성 예약 목록 조회
 */
export function getReservationsByDate(dateStr: string): OperationReservationItem[] {
  const targetDate = dateStr || todayString;
  return UNIFIED_RESERVATIONS.filter(
    (r) => r.date === targetDate && r.isActive
  );
}

/**
 * 특정 회차/방향/날짜의 기사용 승객 목록 조회
 */
export function getDriverPassengers(
  dateStr: string,
  round: number,
  direction: "outbound" | "inbound"
): DriverPassengerItem[] {
  const list = getReservationsByDate(dateStr);
  return list
    .filter((r) => r.roundNumber === round && r.direction === direction)
    .map(toDriverPassengerItem);
}

/**
 * 고객용 전체 예약 목록 조회
 */
export function getCustomerReservations(): Reservation[] {
  return UNIFIED_RESERVATIONS.filter((r) => r.isActive).map(toCustomerReservation);
}

/**
 * 예약 추가 (고객앱 또는 관리자앱에서 호출)
 */
export function addUnifiedReservation(item: OperationReservationItem): OperationReservationItem {
  const existingIdx = UNIFIED_RESERVATIONS.findIndex((r) => r.id === item.id);
  if (existingIdx >= 0) {
    UNIFIED_RESERVATIONS[existingIdx] = { ...item, updatedAt: new Date().toISOString() };
    return UNIFIED_RESERVATIONS[existingIdx];
  } else {
    const newItem = {
      ...item,
      id: item.id || `RSV-${Date.now().toString(36).toUpperCase()}`,
      isActive: true,
      createdAt: item.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    UNIFIED_RESERVATIONS.unshift(newItem);
    return newItem;
  }
}

/**
 * 예약 수정
 */
export function updateUnifiedReservation(
  id: string,
  updates: Partial<OperationReservationItem>
): OperationReservationItem | null {
  const idx = UNIFIED_RESERVATIONS.findIndex((r) => r.id === id);
  if (idx < 0) return null;

  UNIFIED_RESERVATIONS[idx] = {
    ...UNIFIED_RESERVATIONS[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  return UNIFIED_RESERVATIONS[idx];
}

/**
 * 예약 소프트 딜리트 / 취소
 */
export function deleteUnifiedReservation(id: string): boolean {
  const idx = UNIFIED_RESERVATIONS.findIndex((r) => r.id === id);
  if (idx < 0) return false;

  UNIFIED_RESERVATIONS[idx].isActive = false;
  UNIFIED_RESERVATIONS[idx].updatedAt = new Date().toISOString();
  return true;
}

/**
 * 기사의 승차 완료 체크 토글
 */
export function toggleUnifiedBoarded(id: string): {
  id: string;
  boardedStatus: "boarded" | "waiting";
  item: OperationReservationItem | null;
} {
  const idx = UNIFIED_RESERVATIONS.findIndex((r) => r.id === id);
  if (idx < 0) {
    return { id, boardedStatus: "waiting", item: null };
  }

  const nextStatus =
    UNIFIED_RESERVATIONS[idx].boardedStatus === "boarded" ? "waiting" : "boarded";

  UNIFIED_RESERVATIONS[idx].boardedStatus = nextStatus;
  UNIFIED_RESERVATIONS[idx].updatedAt = new Date().toISOString();

  return { id, boardedStatus: nextStatus, item: UNIFIED_RESERVATIONS[idx] };
}

// ----------------------------------------------------------------------------
// 7. 실시간 운행 상태 접근 함수들
// ----------------------------------------------------------------------------
export function getLiveTripStatus(): LiveTripStatus {
  return { ...GLOBAL_LIVE_TRIP };
}

export function updateLiveTripStatus(updates: Partial<LiveTripStatus>): LiveTripStatus {
  GLOBAL_LIVE_TRIP = {
    ...GLOBAL_LIVE_TRIP,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  return GLOBAL_LIVE_TRIP;
}
