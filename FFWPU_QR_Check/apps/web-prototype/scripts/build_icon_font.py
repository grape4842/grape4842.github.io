"""
Material Symbols Rounded 아이콘 글꼴을 앱에 쓰는 기호만 남겨 작게 만든다 (FILL 1 · 굵기 700 고정).
원본: 사이트의 icon/Material_Symbols_Outlined,Material_Symbols_Rounded,Material_Symbols_Sharp/Material_Symbols_Rounded/
아이콘을 더하면 src/components/icons.tsx의 CODEPOINTS와 아래 NAMES에 같이 넣고 다시 실행한다.

  pip install fonttools brotli
  python scripts/build_icon_font.py
"""
import pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

HERE = pathlib.Path(__file__).resolve().parent
SITE = HERE.parents[2]
SRC = SITE / "icon" / "Material_Symbols_Outlined,Material_Symbols_Rounded,Material_Symbols_Sharp" / "Material_Symbols_Rounded" / "MaterialSymbolsRounded-VariableFont_FILL,GRAD,opsz,wght.ttf"
OUT = HERE.parent / "src" / "assets" / "fonts" / "material_symbols_rounded.woff2"
NAMES = "settings,edit,delete,close,add,calendar_month,filter_list,history,image,check,lock,print,download,badge,unfold_more,arrow_upward,arrow_downward,hourglass_top,mobile_arrow_right,language,person,search,timer,family_restroom,photo_camera,wallet,child_care,volume_up,fingerprint,check_circle,cancel,chevron_right,chevron_left,qr_code_scanner,person_add".split(",")

font = instancer.instantiateVariableFont(TTFont(SRC), {"FILL": 1, "wght": 700, "GRAD": 0, "opsz": 24})
by_glyph = {}
for cp, glyph in font.getBestCmap().items():
    if 0xE000 <= cp <= 0xF8FF or cp >= 0xF0000:
        by_glyph.setdefault(glyph, cp)
missing = [n for n in NAMES if n not in by_glyph]
if missing:
    raise SystemExit(f"글꼴에 없는 아이콘: {missing}")
opts = subset.Options()
opts.layout_features = []  # 글자 조합(ligature) 대신 코드포인트로 그린다 → 파일이 작다
opts.flavor = "woff2"
subsetter = subset.Subsetter(opts)
subsetter.populate(unicodes=[by_glyph[n] for n in NAMES])
subsetter.subset(font)
subset.save_font(font, str(OUT), opts)
for n in NAMES:
    print(f"  {n}: 0x{by_glyph[n]:x},")
