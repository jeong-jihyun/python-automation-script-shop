const P = {
  hand: "M8 12V5.500a1.500 1.500 0 0 1 3 0V11m0-6.500a1.500 1.500 0 0 1 3 0V11m0-5a1.500 1.500 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-4a1.600 1.600 0 0 1 2.700-1.600L8 13",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  orders: "M9 6h11M9 12h11M9 18h11M4 6h.010M4 12h.010M4 18h.010",
  templates: "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2",
  revenue: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  sell: "M4 4h8l8 8-8 8-8-8zM8.500 8.500h.010",
  me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6",
  plus: "M12 5v14M5 12h14",
  back: "M15 5l-7 7 7 7",
  ask: "M5 5h14v11H10l-5 4z",
  code: "M9 7l-5 5 5 5M15 7l5 5-5 5",
  play: "M7 5l12 7-12 7z",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  copy: "M10 8h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM4 16V6a2 2 0 0 1 2-2h10",
};
export type IconName = keyof typeof P;
export const Icon = ({ name }: { name: IconName }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]} /></svg>;
