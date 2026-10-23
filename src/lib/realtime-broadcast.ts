// ============================================================================
// 아덴힐 스마트 셔틀 - 초정밀 브라우저 실시간 동기화 브로드캐스터
// 관리자앱, 기사앱, 고객용앱 간 탭/창/기기 실시간 이벤트 전파 및 리스너
// ============================================================================

export type RealtimeSyncEventType =
  | "RESERVATION_MUTATED"      // 예약 추가, 수정, 삭제, 취소
  | "BOARDING_STATUS_CHANGED"  // 기사 승차 완료 체크/토글
  | "TRIP_STATUS_UPDATED"      // 기사 실시간 운행 구간/상태 보고
  | "NOTICE_PUBLISHED"         // 관리자 긴급 공지사항 등록
  | "MASTER_DATA_CHANGED";     // 차량, 기사, 기본 정책 변경

export interface RealtimeSyncPayload {
  type: RealtimeSyncEventType;
  source: "admin" | "driver" | "customer";
  timestamp: number;
  data?: any;
}

const CHANNEL_NAME = "ARDEN_HILL_SHUTTLE_REALTIME_SYNC";
const LOCAL_STORAGE_PULSE_KEY = "AH_REALTIME_PULSE";

let broadcastChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined") return null;
  if (!broadcastChannel && "BroadcastChannel" in window) {
    try {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch (e) {
      console.warn("[BroadcastChannel init error]:", e);
    }
  }
  return broadcastChannel;
}

/**
 * 실시간 변경 이벤트를 다른 모든 탭 및 창으로 즉시 브로드캐스트 전파
 */
export function broadcastRealtimeSync(
  type: RealtimeSyncEventType,
  source: "admin" | "driver" | "customer",
  data?: any
) {
  if (typeof window === "undefined") return;

  const payload: RealtimeSyncPayload = {
    type,
    source,
    timestamp: Date.now(),
    data,
  };

  // 1. BroadcastChannel을 통한 다른 브라우저 탭에 0초 전파
  const channel = getBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage(payload);
    } catch (e) {
      console.error("[BroadcastChannel postMessage error]:", e);
    }
  }

  // 2. localStorage 스토리지 이벤트를 통한 크로스 탭 폴백 전파
  try {
    localStorage.setItem(LOCAL_STORAGE_PULSE_KEY, JSON.stringify(payload));
  } catch (e) {
    // quota exceeded or private mode
  }

  // 3. 현재 창 내부(같은 페이지 내 컴포넌트 간) CustomEvent 디스패치
  window.dispatchEvent(new CustomEvent("shuttle-realtime-sync", { detail: payload }));
}

/**
 * 다른 창이나 탭에서 발생한 실시간 변경 이벤트를 감지하는 리스너 등록
 * @param onSync 변경 감지 시 실행할 콜백 함수
 * @returns 리스너 해제 함수 (useEffect cleanup용)
 */
export function subscribeRealtimeSync(
  onSync: (payload: RealtimeSyncPayload) => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  // 1. BroadcastChannel 메시지 핸들러
  const channel = getBroadcastChannel();
  const handleChannelMessage = (ev: MessageEvent) => {
    if (ev.data && ev.data.type) {
      onSync(ev.data as RealtimeSyncPayload);
    }
  };

  if (channel) {
    channel.addEventListener("message", handleChannelMessage);
  }

  // 2. localStorage 스토리지 이벤트 핸들러
  const handleStorageChange = (ev: StorageEvent) => {
    if (ev.key === LOCAL_STORAGE_PULSE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue) as RealtimeSyncPayload;
        onSync(parsed);
      } catch (e) {
        // ignore
      }
    }
  };

  window.addEventListener("storage", handleStorageChange);

  // 3. 같은 창 내부 CustomEvent 리스너
  const handleCustomEvent = (ev: Event) => {
    const customEv = ev as CustomEvent<RealtimeSyncPayload>;
    if (customEv.detail) {
      onSync(customEv.detail);
    }
  };

  window.addEventListener("shuttle-realtime-sync", handleCustomEvent);

  // 해제 함수 반환
  return () => {
    if (channel) {
      channel.removeEventListener("message", handleChannelMessage);
    }
    window.removeEventListener("storage", handleStorageChange);
    window.removeEventListener("shuttle-realtime-sync", handleCustomEvent);
  };
}
