import { createContext, use } from 'react';

/** Yordam rejimi: yoqilganda menyu va kartalarda "i" belgilari chiqadi. */
export const HelpModeContext = createContext({ enabled: false, toggle: () => {} });

export const useHelpMode = () => use(HelpModeContext);
