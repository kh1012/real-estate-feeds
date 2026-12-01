import type { DashboardData } from "@/lib/types";
import { glossary } from "./glossary";

/**
 * 실제 뉴스 · SNS 연결 전 화면을 확인하기 위한 예시 자료.
 * 정책 · 대출 규칙은 2025년 하반기 발표 내용을 바탕으로 썼고,
 * 여론 수치와 대표 반응은 모두 만든 값이다. 투자 판단의 근거로 쓰지 않는다.
 */
export const mockDashboard: DashboardData = {
  meta: {
    generatedAt: "2026-12-01T07:00:00+09:00",
    source: "mock",
    isSample: true,
  },

  briefing: {
    date: "2026-12-01T07:00:00+09:00",
    title:
      "대출 문턱은 높게 유지되고 서울 거래는 숨 고르기 중입니다. 연말 기준금리 결정이 다음 변수입니다.",
    points: [
      {
        id: "b-policy",
        category: "policy",
        keyword: "규제지역 유지",
        headline:
          "서울 전역 토지거래허가구역 지정이 이어지면서 실거주가 아닌 매수는 사실상 막혀 있습니다.",
        detail:
          "허가구역 안에서 아파트를 사려면 구청 허가를 받고 2년 동안 직접 살아야 합니다. 세입자를 끼고 사는 갭투자 수요가 빠지면서 거래가 줄었고, 규제를 피한 수요는 경기 일부 지역으로 옮겨 가고 있습니다.",
        signal: "flat",
        signalLabel: "규제 유지",
      },
      {
        id: "b-loan",
        category: "loan",
        keyword: "스트레스 DSR",
        headline:
          "수도권 주택담보대출은 스트레스 금리 3%p를 더해 DSR을 계산해, 같은 소득으로 빌릴 수 있는 돈이 줄었습니다.",
        detail:
          "연소득 7,000만 원, 30년 원리금 균등 상환이라면 한도가 약 4.9억 원에서 3.5억 원 수준으로 내려갑니다. 시가 15억 원 이하 주택의 주택담보대출 최대 6억 원 한도도 그대로입니다.",
        signal: "down",
        signalLabel: "한도 축소",
      },
      {
        id: "b-market",
        category: "market",
        keyword: "거래 양극화",
        headline:
          "서울 아파트 거래량은 줄었지만 강남 · 한강변 실거래가는 높게 유지되는 양극화가 이어집니다.",
        detail:
          "거래가 적을 때는 소수의 신고가 거래가 평균을 끌어올려 지표와 체감이 크게 다릅니다. 외곽은 호가를 낮춘 매물이 쌓이는 반면 거래는 드뭅니다.",
        signal: "flat",
        signalLabel: "지역별 차이 확대",
      },
    ],
  },

  // 실제 피드는 lib/pipeline/indicators.ts 가 한국부동산원 · 한국은행 값으로 만든다
  indicators: [
    {
      id: "seoul-sale",
      label: "서울 아파트 매매가격지수",
      value: "+0.01%",
      caption: "지난주 대비",
      delta: "전주 +0.03%",
      signal: "flat",
      period: "11월 4주",
      source: "한국부동산원",
      series: [102.62, 102.71, 102.8, 102.88, 102.95, 103.02, 103.09, 103.15, 103.21, 103.28, 103.31, 103.32].map(
        (value, i) => ({ label: `${i + 1}`, value }),
      ),
      termId: "price-index",
    },
    {
      id: "seoul-jeonse",
      label: "서울 아파트 전세가격지수",
      value: "+0.14%",
      caption: "지난주 대비",
      delta: "전주 +0.14%",
      signal: "up",
      period: "11월 4주",
      source: "한국부동산원",
      series: [102.3, 102.42, 102.55, 102.69, 102.83, 102.97, 103.12, 103.35, 103.49, 103.66, 103.8, 103.94].map(
        (value, i) => ({ label: `${i + 1}`, value }),
      ),
      termId: "price-index",
    },
    {
      id: "seoul-trades",
      label: "서울 아파트 매매 거래량",
      value: "4,231건",
      caption: "월간",
      delta: "전달보다 +8%",
      signal: "up",
      period: "10월",
      source: "한국부동산원",
      series: [5945, 5599, 6433, 7521, 8946, 7742, 6564, 4589, 3915, 4231].map((value, i) => ({
        label: `${i + 1}월`,
        value,
      })),
      termId: "transaction-volume",
    },
    {
      id: "mortgage-rate",
      label: "주택담보대출 금리",
      value: "4.98%",
      caption: "은행 신규 대출 평균",
      delta: "전달보다 +0.10%p",
      note: "기준금리 3.00%",
      signal: "up",
      period: "10월",
      source: "한국은행",
      series: [4.29, 4.32, 4.34, 4.31, 4.32, 4.36, 4.48, 4.66, 4.88, 4.98].map((value, i) => ({
        label: `${i + 1}월`,
        value,
      })),
      termId: "mortgage-rate",
    },
  ],

  publicVoice: {
    collectedAt: "2026-12-01T06:00:00+09:00",
    sampleSize: 12480,
    windowDays: 7,
    channels: [
      { channel: "community", share: 46 },
      { channel: "sns", share: 31 },
      { channel: "comments", share: 23 },
    ],
    overall: { hope: 27, neutral: 25, worry: 48, score: -21, label: "우려 우세" },
    issues: [
      {
        id: "loan-limit",
        label: "대출 한도 축소",
        summary: "연봉은 그대로인데 빌릴 수 있는 돈만 줄었다는 불만이 가장 많습니다.",
        mentions: 3420,
        change: 8,
        score: -62,
        mix: { hope: 10, neutral: 18, worry: 72 },
        pros: [
          "가계부채가 너무 늘어 관리가 불가피하다는 의견",
          "무리한 영끌 매수를 막아 준다는 평가",
        ],
        cons: [
          "갈아타기를 준비하던 실수요자까지 막힌다",
          "결국 현금이 많은 사람만 서울 집을 살 수 있다",
        ],
        voices: [
          {
            text: "스트레스 DSR로 다시 계산해 보니 한도가 1억 넘게 줄었어요. 갈아타기 계획을 다시 짜야 합니다.",
            channel: "community",
          },
          {
            text: "대출 없이 살 수 있는 사람만 서울 집을 사는 구조가 됐다는 말이 많네요.",
            channel: "comments",
          },
        ],
      },
      {
        id: "rate-up",
        label: "대출 이자 부담",
        summary: "기준금리가 오른 뒤 대출 금리도 계속 올라 이자 부담이 커졌다는 이야기가 늘었습니다.",
        mentions: 2610,
        change: 38,
        score: -30,
        mix: { hope: 14, neutral: 42, worry: 44 },
        pros: ["가계부채와 집값 과열을 누르는 데 필요하다는 의견", "예금 금리가 올라 현금을 가진 사람에게는 기회"],
        cons: [
          "변동금리로 빌린 사람의 이자가 크게 늘었다",
          "스트레스 DSR에 금리까지 올라 한도가 더 줄었다",
        ],
        voices: [
          {
            text: "변동금리라 이번 달 이자가 작년보다 20만 원 넘게 늘었어요. 고정금리로 갈아탈지 고민입니다.",
            channel: "sns",
          },
          {
            text: "금리가 더 오를지 이제 멈출지 묻는 글에 댓글이 가장 많이 달립니다.",
            channel: "community",
          },
        ],
      },
      {
        id: "polarization",
        label: "서울 핵심지 vs 외곽",
        summary: "오르는 곳만 오른다는 체감이 강하고, 외곽은 거래 자체가 없다는 이야기가 많습니다.",
        mentions: 2180,
        change: 4,
        score: -6,
        mix: { hope: 30, neutral: 34, worry: 36 },
        pros: ["핵심지 실거래가가 버텨 시장 바닥이 단단하다는 해석", "외곽 급매는 실수요자에게 기회"],
        cons: ["실거래가 평균이 체감과 너무 다르다", "외곽은 팔고 싶어도 팔리지 않는다"],
        voices: [
          {
            text: "뉴스에는 신고가라는데 우리 동네는 호가를 내려도 보러 오는 사람이 없어요.",
            channel: "community",
          },
          {
            text: "같은 서울인데 구마다 다른 시장 같다는 말에 공감이 많이 붙었습니다.",
            channel: "comments",
          },
        ],
      },
      {
        id: "jeonse",
        label: "전세 매물 부족",
        summary: "갭투자가 막히면서 전세 매물이 줄고 전셋값이 오른다는 걱정이 늘었습니다.",
        mentions: 1950,
        change: 22,
        score: -40,
        mix: { hope: 10, neutral: 40, worry: 50 },
        pros: ["전세가율이 오르면 집값 하단을 받쳐 준다는 의견"],
        cons: ["재계약 때 보증금을 크게 올려 달라는 집주인이 늘었다", "월세로 밀려나는 세입자가 많아진다"],
        voices: [
          {
            text: "전세 매물이 단지 전체에 두세 개뿐이에요. 결국 반전세로 계약했습니다.",
            channel: "community",
          },
          {
            text: "갭투자를 막으니 전세 공급도 같이 줄어드는 게 보인다는 글이 많습니다.",
            channel: "sns",
          },
        ],
      },
      {
        id: "land-permit",
        label: "토허제 실거주 의무",
        summary: "토지거래허가구역의 2년 실거주 의무 때문에 이사 · 갈아타기 계획이 꼬였다는 글이 많습니다.",
        mentions: 1640,
        change: -9,
        score: -28,
        mix: { hope: 20, neutral: 32, worry: 48 },
        pros: ["투기 수요를 걸러 실수요자 중심 시장이 된다"],
        cons: ["세 낀 집은 사실상 팔 수 없다", "직장 이동 같은 사정을 반영하지 못한다"],
        voices: [
          {
            text: "세입자 계약이 1년 남았는데 그 집은 살 수 없다고 해서 계약이 깨졌어요.",
            channel: "community",
          },
          {
            text: "처음보다 이야기가 줄었지만 여전히 거래를 막는 제일 큰 이유라는 의견이 많습니다.",
            channel: "comments",
          },
        ],
      },
      {
        id: "subscription",
        label: "청약 쏠림",
        summary: "분양가상한제 단지 청약에 시세보다 싸게 받을 기회를 노리는 수요가 몰립니다.",
        mentions: 1210,
        change: 16,
        score: 22,
        mix: { hope: 42, neutral: 38, worry: 20 },
        pros: ["무주택자가 시세보다 싸게 집을 마련할 수 있는 길", "새 아파트 공급이 이어진다"],
        cons: ["경쟁률이 높아 가점이 낮으면 기대하기 어렵다", "중도금 대출 규제로 자금 계획이 빠듯하다"],
        voices: [
          {
            text: "가점 50점대로는 서울은 어렵다고 보고 경기 분양가상한제 단지로 눈을 돌렸어요.",
            channel: "sns",
          },
          {
            text: "당첨되면 좋지만 잔금을 어떻게 마련할지가 더 걱정이라는 댓글이 많습니다.",
            channel: "comments",
          },
        ],
      },
    ],
  },

  glossary,

  articles: [
    {
      id: "a-policy-1",
      category: "policy",
      title: "토지거래허가구역에서 아파트 사기, 순서대로 정리",
      conclusion: "허가 신청부터 2년 실거주까지 순서를 지켜야 하고, 세입자가 있는 집은 사실상 살 수 없습니다.",
      points: [
        "계약 전에 구청에 허가부터 신청합니다",
        "허가를 받은 뒤 정해진 기간 안에 직접 입주해야 합니다",
        "2년 동안 세를 줄 수 없어 갭투자는 불가능합니다",
      ],
      readMinutes: 3,
      sourceLabel: "정책 해설",
      publishedAt: "2026-11-30T09:00:00+09:00",
    },
    {
      id: "a-policy-2",
      category: "policy",
      title: "규제지역이 되면 달라지는 세 가지",
      conclusion: "대출 한도가 줄고, 다주택자 세금이 무거워지고, 청약 요건이 까다로워집니다.",
      points: [
        "LTV가 40%로 낮아져 자기 돈이 더 필요합니다",
        "두 채 이상 가진 사람은 취득세 부담이 커집니다",
        "청약 재당첨 제한과 거주 요건이 생깁니다",
      ],
      readMinutes: 2,
      sourceLabel: "정책 해설",
      publishedAt: "2026-11-28T09:00:00+09:00",
    },
    {
      id: "a-policy-3",
      category: "policy",
      title: "공급 대책, 언제 체감될까",
      conclusion: "착공부터 입주까지 보통 3년 이상 걸려 당장의 집값보다 몇 년 뒤 공급에 영향을 줍니다.",
      points: [
        "발표된 물량과 실제 착공 물량은 다르게 봐야 합니다",
        "입주 물량이 많은 해에는 그 지역 전셋값이 먼저 움직입니다",
        "청약 계획이 있다면 사전 공고 일정부터 확인하세요",
      ],
      readMinutes: 4,
      sourceLabel: "정책 해설",
      publishedAt: "2026-11-26T09:00:00+09:00",
    },
    {
      id: "a-loan-1",
      category: "loan",
      title: "스트레스 DSR 3%p, 내 대출 한도는 얼마나 줄까",
      conclusion: "연소득 7,000만 원 · 30년 상환이면 한도가 약 4.9억 원에서 3.5억 원으로 1.4억 원 가까이 줄어듭니다.",
      points: [
        "실제 금리 4%에 스트레스 금리 3%p를 더해 7%로 계산합니다",
        "주기형 · 혼합형 고정금리를 고르면 더하는 폭이 줄어듭니다",
        "신용대출이 따로 있으면 한도는 더 줄어듭니다",
      ],
      readMinutes: 2,
      sourceLabel: "대출 가이드",
      publishedAt: "2026-11-30T12:00:00+09:00",
    },
    {
      id: "a-loan-2",
      category: "loan",
      title: "디딤돌 · 신생아 특례, 나에게 맞는 정책 대출 고르기",
      conclusion: "2년 안에 아이를 낳았다면 신생아 특례대출이, 그 밖의 무주택자는 디딤돌대출이 먼저 볼 선택지입니다.",
      points: [
        "두 대출 모두 소득 · 집값 · 대출 한도 기준이 있습니다",
        "신생아 특례대출은 금리가 더 낮고 소득 기준이 넓습니다",
        "은행 대출보다 심사 기간이 길어 잔금 일정에 여유를 두세요",
      ],
      readMinutes: 3,
      sourceLabel: "대출 가이드",
      publishedAt: "2026-11-27T12:00:00+09:00",
    },
    {
      id: "a-loan-3",
      category: "loan",
      title: "금리가 오를 때, 고정금리와 변동금리 중 무엇을 고를까",
      conclusion: "금리가 오르는 동안에는 변동금리 이자가 먼저 늘어납니다. 주기형 고정금리로 이자를 묶고, 중도상환수수료가 사라지는 3년 뒤 다시 따져 보세요.",
      points: [
        "변동금리는 금리 변화가 빨리 반영되고, 스트레스 DSR 한도도 가장 많이 줄어듭니다",
        "5년 주기형은 한도와 금리 안정성 사이의 중간 선택지입니다",
        "중도상환수수료는 보통 3년이 지나면 없어집니다",
      ],
      readMinutes: 2,
      sourceLabel: "대출 가이드",
      publishedAt: "2026-11-25T12:00:00+09:00",
    },
    {
      id: "a-market-1",
      category: "market",
      title: "거래는 줄었는데 왜 신고가 소식은 계속 들릴까",
      conclusion: "거래가 적을 때는 소수의 비싼 거래가 평균을 끌어올립니다. 지역별 거래 건수를 함께 봐야 합니다.",
      points: [
        "실거래가 평균보다 거래 건수 추이를 먼저 보세요",
        "같은 단지 안에서도 층 · 향에 따라 가격 차이가 큽니다",
        "호가를 낮춘 매물이 쌓이는지도 함께 확인하세요",
      ],
      readMinutes: 2,
      sourceLabel: "시장 분석",
      publishedAt: "2026-11-30T15:00:00+09:00",
    },
    {
      id: "a-market-2",
      category: "market",
      title: "전세가율로 보는 우리 동네 전세 안전도",
      conclusion: "전세가율이 70%를 넘으면 위험 신호입니다. 계약 전에 전세보증보험 가입이 되는지부터 확인하세요.",
      points: [
        "같은 단지 최근 매매 실거래가로 전세가율을 계산합니다",
        "선순위 대출이 있으면 실제 위험은 더 큽니다",
        "보증보험 가입이 안 되는 집은 피하는 것이 안전합니다",
      ],
      readMinutes: 3,
      sourceLabel: "시장 분석",
      publishedAt: "2026-11-29T15:00:00+09:00",
    },
    {
      id: "a-market-3",
      category: "market",
      title: "서울 대신 경기? 규제를 피해 옮겨 가는 수요",
      conclusion: "교통이 좋아지는 경기 지역으로 수요가 옮겨 가고 있지만, 거래량이 받쳐 주는지부터 확인해야 합니다.",
      points: [
        "규제지역 밖은 LTV · 실거주 의무가 상대적으로 느슨합니다",
        "개통 예정 노선은 실제 개통 시점이 자주 늦어집니다",
        "거래가 적은 단지는 팔 때 시간이 오래 걸릴 수 있습니다",
      ],
      readMinutes: 4,
      sourceLabel: "시장 분석",
      publishedAt: "2026-11-24T15:00:00+09:00",
    },
  ],
};
