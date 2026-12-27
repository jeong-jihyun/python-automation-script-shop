"use client";
import { useEffect } from "react";
import { ScriptDetail } from "@/components/Templates";
import { findScripts } from "@/lib/args";
import { SCRIPTS } from "@/lib/library";
import { useTemplates } from "@/lib/templates";
/** 넓은 화면에서는 목록의 첫 스크립트를 바로 보여 준다(폰에서는 숨김) */
export default function Templates() {
  const { q, kind } = useTemplates(), first = findScripts(SCRIPTS, q, kind)[0];
  useEffect(() => { document.title = "템플릿 | 자동손"; }, [first]);
  return first ? <ScriptDetail key={first.n} n={first.n} /> : null;
}
