import { useEffect, useState } from "react";

export interface ViewportMode {
  isPhoneLandscape: boolean;
  isPhonePortrait: boolean;
}

const PHONE_LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 540px)";
const PHONE_PORTRAIT_QUERY = "(orientation: portrait) and (max-width: 640px)";

function readViewportMode(): ViewportMode {
  if (typeof window === "undefined") {
    return { isPhoneLandscape: false, isPhonePortrait: false };
  }
  return {
    isPhoneLandscape: window.matchMedia(PHONE_LANDSCAPE_QUERY).matches,
    isPhonePortrait: window.matchMedia(PHONE_PORTRAIT_QUERY).matches,
  };
}

export function useViewportMode(): ViewportMode {
  const [mode, setMode] = useState<ViewportMode>(readViewportMode);

  useEffect(() => {
    const landscapeMq = window.matchMedia(PHONE_LANDSCAPE_QUERY);
    const portraitMq = window.matchMedia(PHONE_PORTRAIT_QUERY);

    const handleChange = () => {
      setMode({
        isPhoneLandscape: landscapeMq.matches,
        isPhonePortrait: portraitMq.matches,
      });
    };

    landscapeMq.addEventListener("change", handleChange);
    portraitMq.addEventListener("change", handleChange);
    return () => {
      landscapeMq.removeEventListener("change", handleChange);
      portraitMq.removeEventListener("change", handleChange);
    };
  }, []);

  return mode;
}