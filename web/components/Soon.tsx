import { Icon } from "./icons";
import type { IconName } from "./icons";
/** 다음 단계에서 채워질 화면. 무엇이 들어오는지만 알려 준다. */
export const Soon = ({ icon, title, step, items }: { icon: IconName; title: string; step: number; items: string[] }) => (
  <section className="card soon"><span className="ic"><Icon name={icon} /></span><h2>{title}</h2><ul>{items.map((x) => <li key={x}>{x}</li>)}</ul><p className="tag">{step}단계에서 열립니다</p></section>
);
