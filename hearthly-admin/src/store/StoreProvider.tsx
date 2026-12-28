"use client";

import { setupListeners } from "@reduxjs/toolkit/query";
import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "./index";

/** Creates the Redux store once per tab (App Router pattern: never a module singleton). */
export function StoreProvider({
  children,
  store: injected,
}: {
  children: React.ReactNode;
  /** Tests pass their own store. */
  store?: AppStore;
}) {
  const [store] = useState(() => injected ?? makeStore());
  // Refetch on window focus / reconnect for queries that opt in.
  useEffect(() => setupListeners(store.dispatch), [store]);
  return <Provider store={store}>{children}</Provider>;
}
