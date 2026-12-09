"""docs/true_parents_quotes.json에서 출처를 확인한 말씀만 골라 js/auction_quotes.js를 만듭니다.

사용법 (value_auction_game 폴더에서): python tools/build_quotes.py
말씀을 고치거나 채울 때는 JSON 파일을 고친 뒤 이 도구를 다시 실행하세요.
status가 "확인"이고 quote가 비어 있지 않은 항목만 낙찰 축하 화면에 나옵니다.
"""
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
source = json.loads((root / "docs" / "true_parents_quotes.json").read_text(encoding="utf-8"))

quotes = {}
for entry in source:
	quote = str(entry.get("quote") or "").strip()
	if entry.get("status") != "확인" or not quote:
		continue
	quotes[str(int(entry["id"]))] = {
		"quote": quote,
		"speaker": str(entry.get("speaker") or "").strip(),
		# 화면에는 책·연설 출처만 보이고, 옮겨 적은 웹 게시물 정보(괄호 속 카페 이름)는 JSON에만 남깁니다.
		"source": re.sub(r"\s*\([^()]*카페[^()]*\)", "", str(entry.get("source") or "")).strip(),
	}

body = json.dumps(quotes, ensure_ascii=False, indent="\t")
(root / "js" / "auction_quotes.js").write_text(
	"/* 낙찰 축하 화면(sold.html)에 보여 줄 참부모님 말씀.\n"
	" * tools/build_quotes.py가 docs/true_parents_quotes.json에서 출처를 확인한 말씀만 골라 만든 파일입니다. 직접 고치지 마세요. */\n"
	f"window.auction_quotes = {body};\n",
	encoding="utf-8",
)
print(f"말씀 {len(quotes)}개 / 품목 {len(source)}개를 넣었습니다.")
