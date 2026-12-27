"use client";
import { useEffect } from "react";
import { TemplateDetail } from "@/components/Templates";
import { useTemplates } from "@/lib/templates";
export default function Mine() {
  const first = useTemplates().list[0];
  useEffect(() => { document.title = "내 템플릿 | 자동손"; }, [first]);
  return first ? <TemplateDetail id={first.id} /> : null;
}
