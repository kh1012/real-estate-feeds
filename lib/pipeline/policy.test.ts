import { describe, expect, it } from "vitest";
import { buildPolicy, categoryOf, readMinutes, relevance, sentences, topicOf, withPeriod } from "./policy";
import { fetchPolicyNews, htmlToText, parseKoreaDate, parsePolicyNews, type PolicyNews } from "./sources/policy-news";

// 공공데이터포털 명세(policyNewsList2)의 응답 모양
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<response><header><resultCode>0</resultCode><resultMsg>NORMAL SERVICE</resultMsg></header>
<body><NewsItem>
  <NewsItemId>148950001</NewsItemId>
  <ApproveDate>11/28/2026 14:30:00</ApproveDate>
  <Title><![CDATA[수도권 주택 공급 확대 방안 발표]]></Title>
  <SubTitle1><![CDATA[2027년까지 공공주택 5만 호 착공]]></SubTitle1>
  <SubTitle2></SubTitle2>
  <ContentsType>H</ContentsType>
  <DataContents><![CDATA[<p>국토교통부는 28일 수도권 주택 공급 확대 방안을 발표했다.</p><p>정비사업 절차를 줄여 착공 시기를 앞당긴다.</p>]]></DataContents>
  <MinisterCode>국토교통부</MinisterCode>
  <OriginalUrl>https://www.korea.kr/news/policyNewsView.do?newsId=148950001</OriginalUrl>
</NewsItem><NewsItem>
  <NewsItemId>148950002</NewsItemId>
  <ApproveDate>11/29/2026 09:00:00</ApproveDate>
  <Title>청소년 문화 축제 개최</Title>
  <ContentsType>T</ContentsType>
  <DataContents>문화체육관광부는 청소년 문화 축제를 연다.</DataContents>
  <MinisterCode>문화체육관광부</MinisterCode>
</NewsItem></body></response>`;

const news = (o: Partial<PolicyNews>): PolicyNews => ({
  id: "1",
  title: "",
  subTitles: [],
  body: "",
  ministry: "",
  approvedAt: "2026-11-28T09:00:00+09:00",
  url: "https://www.korea.kr/",
  ...o,
});

describe("정책브리핑 응답 읽기", () => {
  it("NewsItem 을 읽고 본문 태그를 걷어낸다", () => {
    const list = parsePolicyNews(xml);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: "148950001",
      title: "수도권 주택 공급 확대 방안 발표",
      subTitles: ["2027년까지 공공주택 5만 호 착공"],
      ministry: "국토교통부",
      approvedAt: "2026-11-28T14:30:00+09:00",
    });
    expect(list[0].body).toBe("국토교통부는 28일 수도권 주택 공급 확대 방안을 발표했다.\n정비사업 절차를 줄여 착공 시기를 앞당긴다.");
    expect(list[1].url).toBe("https://www.korea.kr/news/policyNewsView.do?newsId=148950002");
  });

  it("실제 응답 형식: 부제목 여러 줄 · 빈 태그 · 원문 주소 CDATA", () => {
    // 12-01 실제 응답에서 줄인 것
    const real = `<?xml version="1.0" encoding="UTF-8"?><response>
  <header><resultCode>0</resultCode><resultMsg>NORMAL_SERVICE</resultMsg></header>
  <body><NewsItem>
      <NewsItemId>148976588</NewsItemId>
      <ContentsStatus>U</ContentsStatus>
      <ModifyDate>11/26/2026 16:40:12</ModifyDate>
      <ApproveDate>11/26/2026 16:38:00</ApproveDate>
      <EmbargoDate/>
      <GroupingCode>policy</GroupingCode>
      <Title><![CDATA[내년 수도권 공공주택 5만 6000호 모집…최근 5년 평균의 2배]]></Title>
      <SubTitle1><![CDATA[공공분양 3만 5000호·공공임대 2만 1000호…올해 전망보다 44% 증가<br>매입확약, 모든 공공·민간택지로 확대…준공 후 미분양 매입 수도권까지]]></SubTitle1>
      <SubTitle2/>
      <SubTitle3/>
      <ContentsType>H</ContentsType>
      <DataContents><![CDATA[<p>정부가 내년 수도권에서 공공주택 입주자를 모집한다.&nbsp;</p><br>
<p>최근 5년 연평균 모집 물량의 2배 수준이다.</p><br>]]></DataContents>
      <MinisterCode>국토교통부</MinisterCode>
      <OriginalUrl><![CDATA[https://www.korea.kr/news/policyNewsView.do?newsId=148976588&call_from=openData]]></OriginalUrl>
    </NewsItem><NewsItem>
      <NewsItemId>148976999</NewsItemId>
      <ApproveDate>11/30/2026 14:31:00</ApproveDate>
      <Title><![CDATA[카드포인트를 지역사랑상품권으로]]></Title>
      <SubTitle1/>
      <ContentsType>H</ContentsType>
      <DataContents><![CDATA[<p>본문</p>]]></DataContents>
      <MinisterCode/>
    </NewsItem></body></response>`;
    const [n, noMinistry] = parsePolicyNews(real);
    expect(n.subTitles).toEqual([
      "공공분양 3만 5000호·공공임대 2만 1000호…올해 전망보다 44% 증가",
      "매입확약, 모든 공공·민간택지로 확대…준공 후 미분양 매입 수도권까지",
    ]);
    expect(n.body).toBe("정부가 내년 수도권에서 공공주택 입주자를 모집한다.\n최근 5년 연평균 모집 물량의 2배 수준이다.");
    expect(n.url).toBe("https://www.korea.kr/news/policyNewsView.do?newsId=148976588&call_from=openData");
    expect(noMinistry).toMatchObject({ ministry: "", subTitles: [] });

    // 부제목의 "공공분양" · "미분양" 이 아니라 제목으로 주제 · 분류를 정한다
    const b = buildPolicy([n]);
    expect(b.point.keyword).toBe("주택 공급");
    expect(b.point.detail).toBe(
      "공공분양 3만 5000호·공공임대 2만 1000호…올해 전망보다 44% 증가. 매입확약, 모든 공공·민간택지로 확대…준공 후 미분양 매입 수도권까지. (국토교통부, 11월 26일)",
    );
    expect(b.articles[0]).toMatchObject({
      category: "policy",
      title: "내년 수도권 공공주택 5만 6000호 모집…최근 5년 평균의 2배",
      conclusion: "내년 수도권 공공주택 5만 6000호 모집…최근 5년 평균의 2배",
      points: [
        "공공분양 3만 5000호·공공임대 2만 1000호…올해 전망보다 44% 증가.",
        "매입확약, 모든 공공·민간택지로 확대…준공 후 미분양 매입 수도권까지.",
        "정부가 내년 수도권에서 공공주택 입주자를 모집한다.",
      ],
    });
  });

  it("키 오류는 SourceError", () => {
    const err = `<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</errMsg><returnAuthMsg>등록되지 않은 서비스키</returnAuthMsg></cmmMsgHeader></OpenAPI_ServiceResponse>`;
    expect(() => parsePolicyNews(err)).toThrow("등록되지 않은 서비스키");
  });

  it("날짜 · 엔티티", () => {
    expect(parseKoreaDate("01/05/2026 07:03:09")).toBe("2026-01-05T07:03:09+09:00");
    expect(parseKoreaDate("2026-01-05")).toBe("");
    expect(htmlToText("<b>A&amp;B</b>&nbsp;&#8231;")).toBe("A&B ‧");
  });

  it("오류 글에서 키를 가리고, 한 번도 못 받으면 실패", async () => {
    const key = "SECRET-KEY-123";
    const p = fetchPolicyNews({
      key,
      now: new Date("2026-12-01T00:00:00Z"),
      fetch: async (url) => {
        throw new Error(`connect failed ${url}`);
      },
    });
    await expect(p).rejects.toThrow("[정책브리핑]");
    await expect(p).rejects.not.toThrow(key);
  });

  it("3일씩 나눠 받고 같은 글은 하나로", async () => {
    const urls: string[] = [];
    const list = await fetchPolicyNews({
      key: "k",
      now: new Date("2026-12-01T03:00:00Z"),
      fetch: async (url) => {
        urls.push(url);
        return { ok: true, status: 200, text: async () => xml };
      },
    });
    expect(urls.map((u) => u.match(/startDate=(\d+)&endDate=(\d+)/)!.slice(1).join("-"))).toEqual([
      "20261129-20261201",
      "20261126-20261128",
      "20261125-20261125",
    ]);
    expect(list.map((n) => n.id)).toEqual(["148950002", "148950001"]);
  });
});

describe("정책 줄 고르기", () => {
  it("주택 · 대출 낱말이 없는 글은 버린다", () => {
    const [housing, culture] = parsePolicyNews(xml);
    expect(relevance(housing)).toBeGreaterThan(0);
    expect(relevance(culture)).toBe(0);
  });

  it("주제 · 분류", () => {
    expect(topicOf("스트레스 DSR 3단계 시행")).toBe("대출 규제");
    expect(topicOf("수도권 공공주택 착공")).toBe("주택 공급");
    expect(topicOf("주거 정책 설명회")).toBe("부동산 정책");
    expect(categoryOf(news({ title: "가계부채 관리 방안" }))).toBe("loan");
    expect(categoryOf(news({ title: "11월 주택 거래량 통계" }))).toBe("market");
    expect(categoryOf(news({ title: "재건축 절차 간소화" }))).toBe("policy");
  });

  it("문장 나누기 · 읽는 시간", () => {
    expect(sentences("첫 문장은 이렇게 끝납니다. 두 번째 문장도 충분히 깁니다.\n- 세 번째 줄은 목록 기호로 시작합니다")).toEqual([
      "첫 문장은 이렇게 끝납니다.",
      "두 번째 문장도 충분히 깁니다.",
      "세 번째 줄은 목록 기호로 시작합니다.",
    ]);
    expect(withPeriod('지난 10년 평균보다 50% 확대"')).toBe('지난 10년 평균보다 50% 확대"');
    expect(withPeriod("착공 시기 앞당겨")).toBe("착공 시기 앞당겨.");
    expect(readMinutes("가".repeat(1800))).toBe(3);
    expect(readMinutes("짧음")).toBe(1);
  });

  it("가장 관련 높은 글로 정책 줄, 나머지는 읽을거리", () => {
    const b = buildPolicy(parsePolicyNews(xml));
    expect(b.point).toMatchObject({
      category: "policy",
      keyword: "주택 공급",
      headline: "수도권 주택 공급 확대 방안 발표",
      signalLabel: "국토교통부 발표",
    });
    expect(b.point.detail).toBe(
      "2027년까지 공공주택 5만 호 착공. 국토교통부는 28일 수도권 주택 공급 확대 방안을 발표했다. (국토교통부, 11월 28일)",
    );
    expect(b.articles).toHaveLength(1);
    expect(b.articles[0]).toMatchObject({
      id: "pn-148950001",
      category: "policy",
      conclusion: "수도권 주택 공급 확대 방안 발표",
      sourceLabel: "정책브리핑 · 국토교통부",
    });
    expect(() => buildPolicy([])).toThrow();
  });
});
