"use client";
import { useEffect, useMemo } from "react";
import { ScriptDetail } from "@/components/Templates";
import { byRun, findScripts } from "@/lib/args";
import { SCRIPTS } from "@/lib/library";
import { useRuns } from "@/lib/runs";
import { useTemplates } from "@/lib/templates";
/** 넓은 화면에서는 목록의 첫 스크립트를 바로 보여 준다(폰에서는 숨김) */
export default function Templates() {
  const { q, kind } = useTemplates(), { map, ready, owner } = useRuns();
  // 실행 기록이 나중에 바뀌어도 보고 있던 스크립트가 갑자기 바뀌지 않게, 찾는 말이나 계정이 바뀔 때만 다시 고른다
  const first = useMemo(() => byRun(findScripts(SCRIPTS, q, kind), map)[0], [q, kind, ready, owner]);
  useEffect(() => { document.title = "템플릿 | 자동손"; }, [first]);
  return first ? <ScriptDetail key={first.n} n={first.n} /> : null;
}
