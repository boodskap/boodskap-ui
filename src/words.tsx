// SPDX-License-Identifier: Apache-2.0
"use client";

import { createContext, useContext, type ReactNode } from "react";
import { englishWords, type UiWords } from "./logic";

/**
 * The words the components say themselves ("No value yet", "Save", "5 minutes ago"). Each is said
 * through `useUiWords()`: `const t = useUiWords();` then `t("No value yet")`, with values in
 * {blanks}. With no provider above, that is English, exactly as written. A page in another language
 * wraps itself in `UiWordsProvider` with a `say` that knows each phrase there; a phrase it does not
 * know it should give back in English.
 */
const Context = createContext<UiWords>(englishWords);

export function UiWordsProvider({ say, children }: { say: UiWords; children: ReactNode }) {
  return <Context.Provider value={say}>{children}</Context.Provider>;
}

/** The function to say a phrase with. Hand it on to the pure functions that make sentences: `agoText(ms, t)`. */
export const useUiWords = (): UiWords => useContext(Context);
