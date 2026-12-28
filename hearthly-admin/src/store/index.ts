import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { useDispatch, useSelector } from "react-redux";
import { hearthlyApi } from "./api";
import { sessionReducer } from "./sessionSlice";
import { uiReducer } from "./uiSlice";

const rootReducer = combineReducers({
  [hearthlyApi.reducerPath]: hearthlyApi.reducer,
  ui: uiReducer,
  session: sessionReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/** One store per browser tab (created in StoreProvider); tests create their own. */
export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault().concat(hearthlyApi.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
