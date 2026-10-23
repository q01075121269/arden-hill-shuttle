"use server";

import { reservationFormSchema, ReservationFormInput } from "@/lib/validations/reservation";
import { Reservation, VehicleType } from "@/types";
import {
  addUnifiedReservation,
  updateUnifiedReservation,
  deleteUnifiedReservation,
  getCustomerReservations,
  toOperationReservation,
  toCustomerReservation,
  detectRoundAndDirection,
} from "@/lib/unified-store";

export type ActionResult<T = unknown> =
  | { success: true; data: T; message?: string }
  | { success: false; error: string; fieldErrors?: Record<string, string[]> };

// 서버 액션: 예약 생성
export async function createReservationAction(
  formData: ReservationFormInput
): Promise<ActionResult<Reservation>> {
  // 1. Zod 유효성 검증
  const parsed = reservationFormSchema.safeParse(formData);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    parsed.error.errors.forEach((err) => {
      const field = err.path.join(".");
      if (!fieldErrors[field]) fieldErrors[field] = [];
      fieldErrors[field].push(err.message);
    });
    return {
      success: false,
      error: "입력값 검증에 실패했습니다. 입력란을 확인해 주세요.",
      fieldErrors,
    };
  }

  const data = parsed.data;

  // 2. 비즈니스 로직: 탑승 인원에 따른 차종 자동 배정 (5인 이하 카니발, 6인 이상 카운티)
  const vehicleType: VehicleType = data.passengerCount <= 5 ? "carnival" : "county";
  const vehicleNumber = vehicleType === "carnival" ? "제주 70가 1142 (카니발)" : "제주 72바 5501 (카운티)";
  
  // 3. 요금 계산 (1인당 5,000원)
  const fareAmount = data.passengerCount * 5000;

  // 4. 회차 및 노선 방향 자동 판별
  const { roundNumber, direction } = detectRoundAndDirection(
    data.departureTime,
    data.pickupLocation,
    data.dropoffLocation
  );

  // 5. 통합 저장소에 저장할 레코드 생성
  const newId = `RSV-${Date.now().toString(36).toUpperCase()}`;
  const now = new Date().toISOString();

  const opItem = {
    id: newId,
    date: data.departureDate,
    direction,
    roundNumber,
    timeText: data.departureTime,
    pickupLocation: data.pickupLocation,
    dropoffLocation: data.dropoffLocation,
    passengerName: data.passengerName,
    phone: data.phone,
    passengerCount: data.passengerCount,
    paymentStatus: "unpaid" as const,
    boardedStatus: "waiting" as const,
    notes: "승객 웹 직접 예약 접수",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  // 통합 싱글톤 저장소에 추가 (관리자앱, 기사앱, 고객앱 즉시 동기화)
  addUnifiedReservation(opItem);

  const customerReservation = toCustomerReservation(opItem);

  // 6. Supabase DB 영구 저장 시도 (오류 발생 시에도 인메모리 보존)
  try {
    const { getSupabaseServerClient } = await import("@/lib/supabase");
    const supabase = getSupabaseServerClient();
    await supabase.from("reservations").insert({
      id: customerReservation.id,
      passenger_name: customerReservation.passengerName,
      phone: customerReservation.phone,
      pickup_location: customerReservation.pickupLocation,
      dropoff_location: customerReservation.dropoffLocation,
      departure_date: customerReservation.departureDate,
      departure_time: customerReservation.departureTime,
      passenger_count: customerReservation.passengerCount,
      vehicle_type: customerReservation.vehicleType,
      vehicle_number: customerReservation.vehicleNumber,
      fare_amount: customerReservation.fareAmount,
      payment_status: customerReservation.paymentStatus,
      boarding_status: customerReservation.boardingStatus,
      is_active: customerReservation.is_active,
      created_at: customerReservation.createdAt,
    });
  } catch (dbErr) {
    console.warn("[Supabase reservations insert fallback]:", dbErr);
  }

  return {
    success: true,
    data: customerReservation,
    message: "탑승 예약이 성공적으로 접수되어 관리자 및 기사앱에 실시간 연동되었습니다.",
  };
}

// 서버 액션: 실시간 예약 목록 조회
export async function getReservationsAction(): Promise<ActionResult<Reservation[]>> {
  try {
    const list = getCustomerReservations();
    return { success: true, data: list };
  } catch (err) {
    return { success: false, error: "예약 목록 조회에 실패했습니다." };
  }
}

// 서버 액션: 예약 직접 수정 (승객 요청)
export interface UpdateReservationInput extends ReservationFormInput {
  id: string;
}

export async function updateReservationAction(
  input: UpdateReservationInput
): Promise<ActionResult<Reservation>> {
  if (!input.id) {
    return { success: false, error: "유효하지 않은 예약 번호입니다." };
  }

  // 1. Zod 유효성 검증
  const parsed = reservationFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    parsed.error.errors.forEach((err) => {
      const field = err.path.join(".");
      if (!fieldErrors[field]) fieldErrors[field] = [];
      fieldErrors[field].push(err.message);
    });
    return {
      success: false,
      error: "입력값 검증에 실패했습니다. 입력란을 확인해 주세요.",
      fieldErrors,
    };
  }

  const data = parsed.data;
  const { roundNumber, direction } = detectRoundAndDirection(
    data.departureTime,
    data.pickupLocation,
    data.dropoffLocation
  );

  // 통합 저장소에 업데이트
  const updatedItem = updateUnifiedReservation(input.id, {
    date: data.departureDate,
    direction,
    roundNumber,
    timeText: data.departureTime,
    pickupLocation: data.pickupLocation,
    dropoffLocation: data.dropoffLocation,
    passengerName: data.passengerName,
    phone: data.phone,
    passengerCount: data.passengerCount,
  });

  if (!updatedItem) {
    return { success: false, error: "해당 예약을 찾을 수 없습니다." };
  }

  const customerRes = toCustomerReservation(updatedItem);

  // Supabase 동기화 시도
  try {
    const { getSupabaseServerClient } = await import("@/lib/supabase");
    const supabase = getSupabaseServerClient();
    await supabase
      .from("reservations")
      .update({
        passenger_name: customerRes.passengerName,
        phone: customerRes.phone,
        pickup_location: customerRes.pickupLocation,
        dropoff_location: customerRes.dropoffLocation,
        departure_date: customerRes.departureDate,
        departure_time: customerRes.departureTime,
        passenger_count: customerRes.passengerCount,
        vehicle_type: customerRes.vehicleType,
        vehicle_number: customerRes.vehicleNumber,
        fare_amount: customerRes.fareAmount,
      })
      .eq("id", input.id);
  } catch (err) {
    // fallback
  }

  return {
    success: true,
    data: customerRes,
    message: "예약 정보가 성공적으로 변경되어 모든 시스템에 실시간 반영되었습니다.",
  };
}

// 서버 액션: 예약 취소 (소프트 딜리트 is_active = false 처리)
export async function cancelReservationAction(
  reservationId: string
): Promise<ActionResult<{ id: string; status: string; is_active: boolean }>> {
  if (!reservationId) {
    return { success: false, error: "유효하지 않은 예약 번호입니다." };
  }

  // 통합 저장소에서 소프트 딜리트
  deleteUnifiedReservation(reservationId);

  // Supabase DB 동기화
  try {
    const { getSupabaseServerClient } = await import("@/lib/supabase");
    const supabase = getSupabaseServerClient();
    await supabase
      .from("reservations")
      .update({
        boarding_status: "cancelled",
        is_active: false,
      })
      .eq("id", reservationId);
  } catch (err) {
    // fallback
  }

  return {
    success: true,
    data: {
      id: reservationId,
      status: "cancelled",
      is_active: false,
    },
    message: "예약이 정상 취소되었습니다. 기사 및 관리자 시스템에 실시간 반영되었습니다.",
  };
}
