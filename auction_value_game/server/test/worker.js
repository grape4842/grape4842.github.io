/* 테스트 전용 입구: 시간이 지난 상황을 만들 수 있게 SQL 실행 기능만 더합니다. 배포에는 쓰지 않습니다. */
import worker, { AuctionRoom as BaseRoom, GameLobby, RateLimiter } from "../src/index.js";
export { GameLobby, RateLimiter };
export class AuctionRoom extends BaseRoom {
	async test_sql(query) { return this.sql.exec(query).toArray(); }
}
export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (url.pathname !== "/test_sql") return worker.fetch(request, env);
		const room = env.AUCTION_ROOM.get(env.AUCTION_ROOM.idFromName(url.searchParams.get("room")));
		return Response.json(await room.test_sql(await request.text()));
	}
};
