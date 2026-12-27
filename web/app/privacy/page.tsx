import type { Metadata } from "next";
export const metadata: Metadata = { title: "저장하는 정보" };
export default function Privacy() {
  return <><h1>저장하는 정보</h1><section className="card g text">
    <h2>로그인할 때</h2><p>고른 로그인 방법에서 이름, 이메일, 프로필 사진을 받습니다. 로그인 방법에 따라 이메일이나 사진은 없을 수 있습니다. 이 로그인은 같은 운영자의 다른 앱과 함께 씁니다.</p>
    <h2>자동손에 저장하는 것</h2><p>직접 등록한 주문(이름, 마켓, 금액, 마감, 고객 요청, 메모, 진행 상태)과 마이에서 정한 기본 마켓, 환율, 마감 표시 여부입니다. 본인만 읽고 바꿀 수 있습니다.</p>
    <h2>저장하지 않는 것</h2><p>카드와 계좌 번호, 마켓 비밀번호, 고객이 보낸 샘플 파일은 서버에 저장하지 않습니다.</p>
    <h2>지우는 방법</h2><p>마이의 &lsquo;저장한 내용 지우기&rsquo;를 누르면 주문과 기본값이 바로 지워집니다. 주문 하나만 지우려면 그 주문의 &lsquo;지우기&rsquo;를 누릅니다.</p>
  </section></>;
}
