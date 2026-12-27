import type { NextConfig } from "next";

const forever = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
const config: NextConfig = {
  poweredByHeader: false, turbopack: { root: import.meta.dirname },
  // 파이썬과 글꼴은 이름에 버전이 있고, 스크립트 자료는 주소 뒤에 내용 표시(v)가 붙어 오래 보관해도 된다
  headers: async () => [{ source: "/py/:dir(core-.*)/:file*", headers: forever }, { source: "/py/extra/:file*", headers: forever }, { source: "/lib/:file", has: [{ type: "query", key: "v" }], headers: forever }],
};
export default config;
