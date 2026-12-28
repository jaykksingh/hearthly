import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";

export type ToastTone = "success" | "danger" | "info";

export interface Toast {
  id: string;
  tone: ToastTone;
  message: string;
  /** Auto-dismiss after this many ms (0 keeps it until closed). */
  durationMs: number;
}

interface UiState {
  toasts: Toast[];
}

const MAX_TOASTS = 4;

const uiSlice = createSlice({
  name: "ui",
  initialState: { toasts: [] } as UiState,
  reducers: {
    toastShown: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts.push(action.payload);
        if (state.toasts.length > MAX_TOASTS) state.toasts.shift();
      },
      prepare(input: {
        tone?: ToastTone;
        message: string;
        durationMs?: number;
      }) {
        return {
          payload: {
            id: nanoid(),
            tone: input.tone ?? "info",
            message: input.message,
            durationMs: input.durationMs ?? 4500,
          },
        };
      },
    },
    toastDismissed(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { toastShown, toastDismissed } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
