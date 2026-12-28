"use client";

import { useMemo } from "react";
import { useAppDispatch } from "./index";
import { toastShown, type ToastTone } from "./uiSlice";

/** `const toast = useToast(); toast.success("Saved")` */
export function useToast() {
  const dispatch = useAppDispatch();
  return useMemo(() => {
    const show = (tone: ToastTone) => (message: string, durationMs?: number) =>
      dispatch(toastShown({ tone, message, durationMs }));
    return {
      success: show("success"),
      error: show("danger"),
      info: show("info"),
    };
  }, [dispatch]);
}
