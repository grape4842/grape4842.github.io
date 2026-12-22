// 봇·자동화 도구 User-Agent 거름망 테스트: 정상 앱·브라우저는 통과, 자동화 도구는 차단.
// 실행: npm test (server 폴더)
import { is_bot_user_agent } from "../.test-build/security.mjs";
const req = (ua) => new Request("https://x.test/api/pass/me", { headers: ua === null ? {} : { "User-Agent": ua } });
const cases = [
  ["iPhone Safari", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", false],
  ["삼성 인터넷", "Mozilla/5.0 (Linux; Android 14; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0 Mobile Safari/537.36", false],
  ["삼성 인터넷 30 (Galaxy S25 Ultra)", "Mozilla/5.0 (Linux; Android 16; SM-S938N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/30.0 Chrome/143.0.0.0 Mobile Safari/537.36", false],
  ["삼성 인터넷 Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/30.0 Chrome/143.0.0.0 Safari/537.36", false],
  ["Brave 데스크톱 (Chrome과 같은 UA)", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36", false],
  ["Brave Android", "Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36", false],
  ["Brave iOS (WebKit)", "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1", false],
  ["iOS 앱(URLSession)", "QRCheck/1.0 CFNetwork/1568.100.1 Darwin/24.0.0", false],
  ["Android 앱(OkHttp 4)", "okhttp/4.12.0", false],
  ["Firefox", "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0", false],
  ["curl", "curl/8.5.0", true],
  ["python-requests", "python-requests/2.32.3", true],
  ["헤드리스 크롬", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/125.0 Safari/537.36", true],
  ["GPTBot", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)", true],
  ["sqlmap", "sqlmap/1.8", true],
  ["빈 값", "", true],
  ["없음", null, true],
];
let fail = 0;
for (const [name, ua, expected] of cases) {
  const got = is_bot_user_agent(req(ua));
  console.log(got === expected ? "PASS" : "FAIL", name);
  if (got !== expected) fail++;
}
if (fail) { console.error(fail + "개 실패"); process.exit(1); }
