/* 게임 서버 주소
 * - 실제 사이트(grape4842.github.io): Cloudflare에 올린 서버를 씁니다.
 * - 내 컴퓨터나 같은 와이파이(localhost, 127.0.0.1, 192.168.x.x 등)에서 열면: 같은 컴퓨터의 8787번 포트에 띄운 로컬 서버를 씁니다.
 *   인터넷이 없어도 local_test.ps1로 사이트와 서버를 함께 띄우면 모든 화면을 오가며 테스트할 수 있습니다. */
(function () {
	const host = window.location.hostname;
	const is_local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|::1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host) || /\.(localhost|local|test)$/.test(host);
	window.auction_config = {
		/* localhost는 IPv6(::1)로 먼저 연결되기도 해서, 로컬 서버(127.0.0.1에서 대기)에는 127.0.0.1로 붙습니다. */
		api_url: is_local ? "http://" + (/^(localhost|\[::1\]|::1)$|\.(localhost|test)$/.test(host) ? "127.0.0.1" : host) + ":8787" : "https://value-auction-game.grape4842.workers.dev"
	};
})();
