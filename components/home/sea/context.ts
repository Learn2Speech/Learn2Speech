// How the words on the home page talk to the sea behind them (sea-shell.tsx provides it).
import { createContext, useContext } from "react";

export type Sea = {
  walking: boolean;                            // false in "Read all at once"
  alive: () => boolean;                        // is the 3D scene running right now?
  excite: (amount: number) => void;            // stir the particles
  setCard: (card: HTMLElement | null) => void; // where the particles gather at the sample stop
  regather: () => void;                        // let the particles fall, then gather again
};

export const SeaContext = createContext<Sea>({ walking: false, alive: () => false, excite: () => {}, setCard: () => {}, regather: () => {} });
export const useSea = () => useContext(SeaContext);
