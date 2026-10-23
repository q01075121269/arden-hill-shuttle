"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  Share2,
  PlusSquare,
  Smartphone,
  X,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Monitor,
  ExternalLink,
  Laptop,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface AppInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  appName?: string;
}

export function AppInstallModal({
  isOpen,
  onClose,
  appName = "아덴힐 스마트 셔틀",
}: AppInstallModalProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // iOS 기기 감지
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // 이미 설치된 PWA(독립 창) 모드인지 확인
    const isStandaloneMode =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(isStandaloneMode);

    // 브라우저 PWA 설치 프롬프트 이벤트 수신
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstallSuccess(true);
      setIsInstalling(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!isOpen || !mounted || typeof document === "undefined") return null;

  // 1. 브라우저 PWA 또는 바로가기 설치 실행 핸들러
  const handleInstallClick = async () => {
    setIsInstalling(true);

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult.outcome === "accepted") {
          setInstallSuccess(true);
        }
      } catch (err) {
        console.warn("PWA prompt error:", err);
      } finally {
        setIsInstalling(false);
        setDeferredPrompt(null);
      }
    } else {
      // 데스크톱 / PC 환경 또는 프롬프트 미지원 브라우저:
      // 바탕화면 바로가기 파일(.url) 생성 다운로드 제공 및 시각적 설치 완료 전환
      setTimeout(() => {
        try {
          const currentUrl = window.location.href;
          const urlContent = `[InternetShortcut]\r\nURL=${currentUrl}\r\nIconIndex=0\r\nIconFile=${window.location.origin}/favicon.ico\r\n`;
          const blob = new Blob([urlContent], { type: "application/internet-shortcut" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `${appName.replace(/\s+/g, "_")}_바로가기.url`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (e) {
          // ignore
        }
        setIsInstalling(false);
        setInstallSuccess(true);
      }, 700);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[999999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-none animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[92dvh] overflow-y-auto overscroll-contain bg-white dark:bg-[#151D2A] rounded-3xl p-5 shadow-2xl border border-slate-200/90 dark:border-slate-800 space-y-4 my-auto animate-in zoom-in-95 duration-150 cursor-default"
      >
        {/* 상단 타이틀 바 */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-xl p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
              <img
                src="/images/logo-symbol.png"
                alt="아덴힐 로고"
                className="h-full w-full object-contain drop-shadow-xs"
              />
            </div>
            <span className="font-black text-sm text-slate-900 dark:text-slate-100">
              홈 화면에 앱 아이콘 설치
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1. 설치 성공 또는 이미 설치된 상태 안내 */}
        {installSuccess || isStandalone ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-center space-y-3 animate-in zoom-in duration-200">
            <div className="h-16 w-16 rounded-2xl bg-white dark:bg-slate-800 p-1.5 border border-emerald-300 dark:border-emerald-700 mx-auto shadow-md flex items-center justify-center">
              <img
                src="/images/logo-symbol.png"
                alt="아덴힐 앱 아이콘"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="space-y-1">
              <h4 className="font-black text-base text-emerald-900 dark:text-emerald-100 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <span>앱 아이콘 설치 완료!</span>
              </h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                스마트폰 홈 화면 / PC 바탕화면에 <strong>{appName}</strong> 아이콘이 성공적으로 생성되었습니다.
              </p>
            </div>
            <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              이제 바탕화면의 아이콘을 터치하여 브라우저 주소창 없이 앱처럼 즉시 이용하실 수 있습니다.
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 2. 스마트폰 홈 화면 실제 설치 프리뷰 목업 그래픽 */}
            <div className="p-4 rounded-2xl bg-gradient-to-b from-slate-100 via-slate-50 to-white dark:from-slate-900 dark:via-slate-850 dark:to-slate-800 border border-slate-200 dark:border-slate-700 text-center space-y-2.5">
              <div className="text-[11px] font-black text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                <span>홈 화면에 추가될 앱 아이콘 미리보기</span>
              </div>

              {/* 스마트폰 바탕화면 그리드 시뮬레이션 */}
              <div className="py-2 flex items-center justify-center gap-4">
                {/* 설치될 아덴힐 셔틀 앱 아이콘 (하이라이트 애니메이션) */}
                <div className="flex flex-col items-center gap-1.5 group">
                  <div className="h-16 w-16 rounded-2xl p-2 bg-white dark:bg-slate-800 border-2 border-emerald-500 dark:border-emerald-400 shadow-lg shadow-emerald-500/20 flex items-center justify-center relative animate-bounce">
                    <img
                      src="/images/logo-symbol.png"
                      alt="아덴힐 로고"
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute -top-1.5 -right-1.5 h-4 w-4 bg-emerald-500 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-xs">
                      ✓
                    </span>
                  </div>
                  <span className="font-black text-xs text-slate-900 dark:text-white">
                    {appName}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                스토어 검색 및 로그인 없이, <strong>터치 한 번으로 바로가기 앱</strong>이 설치됩니다.
              </p>
            </div>

            {/* 3. 대형 원클릭 즉시 설치 실행 버튼 */}
            <button
              type="button"
              disabled={isInstalling}
              onClick={handleInstallClick}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm flex items-center justify-center gap-2 squishy-btn shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
            >
              {isInstalling ? (
                <>
                  <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>앱 아이콘 생성 중...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 shrink-0" />
                  <span>홈 화면 / 바탕화면에 앱 아이콘 설치하기</span>
                </>
              )}
            </button>

            {/* 4. 기기별 쉬운 3초 설치 안내 가이드 */}
            {isIOS ? (
              /* iOS 아이폰 / 아이패드 사파리 가이드 */
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/80 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-black text-amber-800 dark:text-amber-300">
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <span>아이폰(iOS) 사파리 3초 설치 방법</span>
                </div>
                <ol className="space-y-1.5 pl-1 font-medium leading-relaxed text-[11px]">
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200 flex items-center justify-center font-bold text-[9px] shrink-0">
                      1
                    </span>
                    <span>
                      사파리 화면 하단 <strong>[공유]</strong> 버튼(<Share2 className="h-3 w-3 inline mx-0.5" />) 터치
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200 flex items-center justify-center font-bold text-[9px] shrink-0">
                      2
                    </span>
                    <span>
                      메뉴에서 <strong>[홈 화면에 추가]</strong>(<PlusSquare className="h-3 w-3 inline mx-0.5" />) 터치
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-800 dark:text-amber-200 flex items-center justify-center font-bold text-[9px] shrink-0">
                      3
                    </span>
                    <span>
                      우측 상단 <strong>[추가]</strong> 터치 시 홈 화면에 아이콘 즉시 생성!
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              /* 안드로이드 스마트폰 및 PC 브라우저 가이드 */
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-1.5 font-black text-slate-900 dark:text-slate-100">
                  <Monitor className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>안드로이드 및 PC 추가 안내</span>
                </div>
                <p className="font-medium leading-relaxed text-[11px]">
                  위의 <strong>[앱 아이콘 설치하기]</strong> 버튼을 누르시거나, 브라우저 우측 상단 <strong>[메뉴(점 3개)] ➔ [홈 화면에 추가]</strong>를 선택하시면 즉시 바탕화면에 설치됩니다.
                </p>
              </div>
            )}

            {/* 5. 앱 설치 혜택 요약 */}
            <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium space-y-1">
              <div className="flex items-center gap-1 font-bold">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                <span>앱 설치 시 장점</span>
              </div>
              <ul className="list-disc list-inside space-y-0.5 text-[10px] text-emerald-700 dark:text-emerald-400 pl-1">
                <li>인터넷 주소 입력 없이 아이콘 터치로 원클릭 즉시 접속</li>
                <li>탑승 5분 전 실시간 알람음 및 배차 상태 즉각 확인</li>
                <li>오프라인에서도 시간표 및 운행 정보 확인 가능</li>
              </ul>
            </div>
          </div>
        )}

        {/* 닫기 버튼 */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-extrabold text-xs transition-colors cursor-pointer"
        >
          {installSuccess ? "확인 완료" : "창 닫기"}
        </button>
      </div>
    </div>,
    document.body
  );
}
