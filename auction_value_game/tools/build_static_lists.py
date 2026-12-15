"""js/auction_values.js의 품목으로 설명 페이지와 활동지 표의 목록을 다시 만듭니다.

사용법 (value_auction_game 폴더에서): python tools/build_static_lists.py
"""
import html
import json
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
values_source = (root / "js" / "auction_values.js").read_text(encoding="utf-8")

categories = {
	key: (short_name, name)
	for key, short_name, name in re.findall(r'key: "(\w+)", order: \d+, short_name: "([^"]+)", name: "([^"]+)"', values_source)
}
values = [
	(int(number), category, lead, short_name)
	for number, category, lead, short_name in re.findall(r'\[(\d+), "(\w+)", "([^"]*)", "([^"]*)"\]', values_source)
]


def replace_between(text, start_marker, end_marker, new_body):
	start = text.index(start_marker) + len(start_marker)
	end = text.index(end_marker, start)
	return text[:start] + new_body + text[end:]


def category_tag(category):
	short_name, name = categories[category]
	return f'<span class="value_category">{short_name} {name}</span>'


def build_value_list():
	rows = []
	for number, category, lead, short_name in values:
		rows.append(
			f'''
						<li data-category="{category}">
							<label class="value_label" for="auction_value{number}">
								<input type="checkbox" class="value_item" id="auction_value{number}">
								<span class="value_text">{html.escape(lead)}
									<span class="value_name">{html.escape(short_name)}</span>
								</span>
							</label>
						</li>'''
		)
	return "".join(rows) + "\n\t\t\t\t\t"


def build_table_rows():
	rows = []
	for number, category, lead, short_name in values:
		rows.append(
			f'''
							<tr data-category="{category}">
								<td class="value_number">{number}</td>
								<td class="auction_items">
									<input type="checkbox" class="auction_item_value" name="" id="auction_item{number}">
									<label for="auction_item{number}">
										<span class="value_text">{category_tag(category)} {html.escape(lead)}
											<span class="value_name">{html.escape(short_name)}</span>
										</span>
									</label>
								</td>
								<td class="value_es_cost">
									<input class="value_cost" maxlength="7" type="text" inputmode="numeric" id="value_es_cost{number}">
									<label for="value_es_cost{number}">게임 포인트</label>
								</td>
								<td class="value_ac_cost">
									<input class="value_cost" maxlength="7" type="text" inputmode="numeric" id="value_ac_cost{number}">
									<label for="value_ac_cost{number}">게임 포인트</label>
								</td>
								<td class="value_memo"><input class="auction_memo" type="text" id="value_memo{number}"></td>
							</tr>'''
		)
	return "".join(rows) + "\n\t\t\t\t\t\t"


def build_hidden_labels():
	groups = [("value_ac_cost", "낙찰로 실제 사용한 금액"), ("value_es_cost", "낙찰 예상 금액"), ("value_memo", "항목 비고")]
	blocks = []
	for prefix, suffix in groups:
		labels = "".join(
			f'\n\t\t\t\t\t\t\t<label for="{prefix}{number}">{html.escape(short_name)}, {suffix}</label>'
			for number, _category, _lead, short_name in values
		)
		blocks.append(f"\n\t\t\t\t\t\t<div>{labels}\n\t\t\t\t\t\t</div>")
	return "".join(blocks) + "\n\t\t\t\t\t"


def build_sheet_rows():
	rows = []
	for row_number, (number, category, lead, short_name) in enumerate(values, start=1):
		short_category, category_name = categories[category]
		rows.append(
			f'''
		<tr class="row{row_number}">
			<td class="column0 value_number">{number}</td>
			<td class="column1 value_items">[{short_category} {category_name}] {html.escape(lead)} {html.escape(short_name)}</td>
			<td class="column2 style5 null"></td>
			<td class="column3 style5 null"></td>
			<td class="column4 style5 null"></td>
		</tr>'''
		)
	return "".join(rows) + "\n\t"


game_page = root / "value_auction_game.html"
text = game_page.read_text(encoding="utf-8")
# 가치관 목록 카드는 이제 게임 안 board.html이 js/auction_values.js로 직접 그립니다.
if '<ol id="value_list">' in text:
	text = replace_between(text, '<ol id="value_list">', "</ol>", build_value_list())
text = replace_between(text, '<table id="value_table_list">', "</table>", text[text.index('<table id="value_table_list">') + len('<table id="value_table_list">'):text.index("<tbody>")] + "<tbody>" + build_table_rows() + "</tbody>\n\t\t\t\t\t")
text = replace_between(text, '</table>\n\t\t\t\t\t<div class="sr_only">', "\n\t\t\t\t\t</div>\n\t\t\t\t\t<form", build_hidden_labels().rstrip("\t").rstrip("\n"))
game_page.write_text(text, encoding="utf-8")

sheet_page = root / "가치관-경매-게임-표.html"
sheet = sheet_page.read_text(encoding="utf-8")
sheet = replace_between(sheet, "<tbody>", "</tbody>", build_sheet_rows())
sheet_page.write_text(sheet, encoding="utf-8")

# 게임 서버도 같은 품목 이름을 씁니다. 서버 목록을 바꾼 뒤에는 server 폴더에서 npx.cmd wrangler deploy를 다시 실행하세요.
server_values = root / "server" / "src" / "auction_values.js"
server_lines = ",\n".join(f"\t{json.dumps(lead + ' ' + short_name, ensure_ascii=False)}" for _number, _category, lead, short_name in values)
server_values.write_text(
	"/* tools/build_static_lists.py가 js/auction_values.js에서 만든 파일입니다. 직접 고치지 말고 그 파일을 고친 뒤 도구를 다시 실행하세요.\n"
	" * 서버가 품목 이름을 고정해 두어, 누군가 화면 코드를 고쳐도 전광판에 임의의 문구를 띄울 수 없습니다. */\n"
	f"export const value_names = [\n{server_lines}\n];\n",
	encoding="utf-8",
	newline="\n",
)
print(f"{len(values)}개 품목으로 목록을 갱신했습니다.")
