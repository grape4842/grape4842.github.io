/* 가치관 경매 품목 목록: 참가자·사회자·전광판 화면이 함께 사용합니다.
 * 품목을 바꾸면 tools/build_static_lists.py를 다시 실행해 설명·활동지 페이지 목록도 맞춰 주세요. */
window.auction_categories = [
	{ key: "individual", order: 1, short_name: "제1축복", name: "개성완성", description: "마음과 몸이 하나 된 참된 나" },
	{ key: "family", order: 2, short_name: "제2축복", name: "가정완성", description: "참사랑으로 하나 된 가정과 식구" },
	{ key: "dominion", order: 3, short_name: "제3축복", name: "만물주관", description: "세상과 만물을 위하여 쓰는 재능과 자원" }
];

/* [번호, 영역, 앞 문구, 품목 이름, 기본 선택 여부] */
window.auction_values = [
	[1, "individual", "하늘부모님과 늘 마음을 나누는", "깊은 기도 생활", true],
	[2, "individual", "마음과 몸이 하나 되어", "양심을 따르는 삶", false],
	[3, "individual", "어떤 시련도 견뎌내는", "인내와 믿음", true],
	[4, "individual", "어떠한 유혹에도 흔들리지 않는", "순결한 마음", false],
	[5, "individual", "끝까지 한결같아 믿음 가는", "근면성실", false],
	[6, "individual", "어떤 어려움도 해결할 수 있는", "삶의 지혜", true],
	[7, "individual", "삶을 긍정적으로 볼 수 있는", "자신감", false],
	[8, "individual", "나를 언제나 온화하게 지키는", "감정 조절 능력", false],
	[9, "individual", "말씀의 뜻을 깊이 깨닫는", "원리 이해력", false],
	[10, "individual", "몸은 튼튼하고 마음은 깨끗한", "건강", false],
	[11, "individual", "결단이 더 이상 어렵지 않은", "뛰어난 판단력", false],
	[12, "individual", "이게 바로 내 모습이야! 내가 원했던", "체형과 외모", true],
	[13, "family", "영원히 서로 위하는", "축복결혼과 행복한 부부", true],
	[14, "family", "참사랑이 넘치는", "행복한 가정", false],
	[15, "family", "사랑하는 엄마 아빠! 건강하고 활기찬", "부모님", true],
	[16, "family", "부모님과 하늘을 기쁘게 해 드리는", "효정의 마음", true],
	[17, "family", "마음을 터놓고 의지할 수 있는", "형제자매", false],
	[18, "family", "목숨을 주어도 아깝지 않은", "우정", false],
	[19, "family", "언제나 함께 웃는", "화목한 식구 공동체", true],
	[20, "family", "모든 사람에게 너그러운", "포용력", false],
	[21, "family", "와하하! 모두를 즐겁게 웃게 하는", "유머감각", false],
	[22, "family", "다음 세대에 이어 줄", "신앙의 전통", false],
	[23, "family", "먼저 다가가 들어 주는", "공감 능력", false],
	[24, "family", "보험 없이 오래오래 건강하게!", "무병장수", false],
	[25, "dominion", "나의 재능을 펼치며 세상을 돕는", "보람 있는 직업", true],
	[26, "dominion", "세계가 인정하는", "예술적 재능", false],
	[27, "dominion", "무엇이든 만들어내는", "뛰어난 손재주", false],
	[28, "dominion", "세상의 모든 것을 아는", "지식", false],
	[29, "dominion", "모든 언어를 자유롭게 구사하는", "어휘력", false],
	[30, "dominion", "사람들이 따르고 싶어 하는", "섬기는 리더십", true],
	[31, "dominion", "평생 걱정 없이 살 수 있는", "엄청나게 많은 돈", true],
	[32, "dominion", "나라를 다스릴 수 있는", "권위와 권력", false],
	[33, "dominion", "수많은 사람이 나를 좋아해!", "엄청난 인기", false],
	[34, "dominion", "여기저기 날아가자! 평생", "세계 여행 이용권", false],
	[35, "dominion", "어려운 이웃과 세계를 돕는", "봉사와 나눔", true],
	[36, "dominion", "자연과 만물을 아끼고 가꾸는", "환경 지킴이 마음", false]
].map(function (item) {
	return { id: item[0], category: item[1], lead: item[2], short_name: item[3], name: item[2] + " " + item[3], selected: item[4] };
});
