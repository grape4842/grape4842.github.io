/** 계절·행사 테마·도장·국기·로고·앱 아이콘·환영 문구·운영 설정 */

import { useEffect, useState } from "react";
import {
  DEFAULT_WELCOME_TEMPLATE,
  append_josa,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  fit_within,
  process_logo,
  render_welcome_message,
  type locale_code,
} from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { ModalDialog } from "../../components/modal_dialog";
import { QrCode } from "../../components/qr_code";
import { BeforeAfter, PassMock, UsageList } from "../../components/before_after";
import { reset_demo, update_organization, use_app_state } from "../../store/store";
import { SeasonalThemeSection, StampSection } from "./theme_manager";
import { Reveal } from "../../components/reveal";

const ICON_PRESETS = [
  { id: "rounded", label: "둥근 사각형", radius: "22%" },
  { id: "circle", label: "원형", radius: "50%" },
  { id: "square", label: "사각형", radius: "0" },
];

export function BrandingTab() {
  return (
    <div className="stack">
      <SeasonalThemeSection />
      <div className="grid">
        <StampSection />
      </div>
      <div className="grid">
        <LogoSection />
        <IconSection />
      </div>
      <WelcomeSection />
      <OperationSection />
    </div>
  );
}

/* ---------------- 로고 ---------------- */

interface processed_logo {
  original_url: string;
  result_url: string;
  width: number;
  height: number;
  background_removed: boolean;
}

async function load_image(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return image;
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function image_to_data_url(data: ImageData): string {
  const canvas = document.createElement("canvas");
  canvas.width = data.width;
  canvas.height = data.height;
  canvas.getContext("2d")?.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}

async function run_logo_pipeline(file: File, tolerance: number, remove_background: boolean): Promise<processed_logo> {
  const image = await load_image(file);
  const size = fit_within(image.naturalWidth, image.naturalHeight, 1024);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("canvas 사용 불가");
  context.drawImage(image, 0, 0, size.width, size.height);
  const original_url = canvas.toDataURL("image/png");
  const source = context.getImageData(0, 0, size.width, size.height);
  const options = remove_background
    ? { tolerance, soft_tolerance: tolerance + 30, padding: 4 }
    : { tolerance: 0, soft_tolerance: 0, padding: 4 };
  const result = process_logo({ width: source.width, height: source.height, data: source.data }, options);
  const output = new ImageData(new Uint8ClampedArray(result.image.data), result.image.width, result.image.height);
  return {
    original_url,
    result_url: image_to_data_url(output),
    width: result.image.width,
    height: result.image.height,
    background_removed: result.background_removed && remove_background,
  };
}

function LogoSection() {
  const logo_url = use_app_state((s) => s.organization.logo_url);
  const org_name = use_app_state((s) => s.organization.name);
  const [file, set_file] = useState<File | null>(null);
  const [tolerance, set_tolerance] = useState(42);
  const [remove_background, set_remove_background] = useState(true);
  const [processed, set_processed] = useState<processed_logo | null>(null);
  const [busy, set_busy] = useState(false);
  const [error, set_error] = useState("");

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    set_busy(true);
    set_error("");
    run_logo_pipeline(file, tolerance, remove_background)
      .then((result) => {
        if (!cancelled) set_processed(result);
      })
      .catch(() => {
        if (!cancelled) set_error("이미지를 읽을 수 없습니다. PNG 또는 JPG 파일인지 확인해 주세요.");
      })
      .finally(() => {
        if (!cancelled) set_busy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [file, tolerance, remove_background]);

  return (
    <section className="card stack" aria-labelledby="logo_heading">
      <h2 id="logo_heading">로고</h2>
      <p className="muted">올리면 배경을 자동으로 투명하게 하고 바깥 여백을 잘라 QR 가운데에 넣습니다.</p>
      <UsageList items={["방문자 패스 맨 위 (교회 이름 옆)", "방문자 패스·등록 완료 화면의 QR 가운데", "관리자 화면의 QR 재발급 미리보기", "인쇄용 명찰 (이름 위 로고와 QR 가운데)"]} />
      <div className="field">
        <label htmlFor="logo_file" className="field_label">
          로고 이미지 파일 (PNG·JPG)
        </label>
        <input
          id="logo_file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="input"
          onChange={(e) => set_file(e.target.files?.[0] ?? null)}
        />
      </div>

      <Reveal open={Boolean(file)}>
      {file ? (
        <>
          <label className="check">
            <input type="checkbox" checked={remove_background} onChange={(e) => set_remove_background(e.target.checked)} />
            <span>배경 투명하게 만들기 (끄면 여백만 자릅니다)</span>
          </label>
          <Reveal open={Boolean(remove_background)}>
          {remove_background ? (
            <div className="field">
              <label htmlFor="logo_tolerance" className="field_label">
                배경 제거 강도: {tolerance}
              </label>
              <input
                id="logo_tolerance"
                type="range"
                min={10}
                max={120}
                step={2}
                value={tolerance}
                onChange={(e) => set_tolerance(Number(e.target.value))}
                style={{ width: "100%", minHeight: "2.75rem", accentColor: "var(--theme_bg)" }}
              />
              <p className="field_hint">로고 가장자리가 지워지면 낮추고, 배경이 남으면 높이세요.</p>
            </div>
          ) : null}
          </Reveal>
        </>
      ) : null}
      </Reveal>

      <p aria-live="polite" className="muted" style={{ margin: 0 }}>
        {busy ? "처리 중…" : processed ? `처리 완료 (${processed.width}×${processed.height}px)` : ""}
      </p>
      {error ? <p className="field_error">{error}</p> : null}

      <Reveal open={Boolean(processed)}>
      {processed ? (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 10rem), 1fr))" }}>
          <figure style={{ margin: 0 }}>
            <div className="checker">
              <img src={processed.original_url} alt="처리 전 원본 로고" />
            </div>
            <figcaption className="muted center">처리 전</figcaption>
          </figure>
          <figure style={{ margin: 0 }}>
            <div className="checker">
              <img src={processed.result_url} alt="처리 후 로고 (투명 배경)" />
            </div>
            <figcaption className="muted center">처리 후 (체크무늬 = 투명)</figcaption>
          </figure>
        </div>
      ) : null}
      </Reveal>

      <Reveal open={Boolean(processed)}>
      {processed ? (
        <BeforeAfter
          summary="왼쪽은 지금 패스, 오른쪽은 이 로고를 적용했을 때의 패스입니다."
          before={<PassMock org_name={org_name} logo_url={logo_url} theme={null} />}
          after={<PassMock org_name={org_name} logo_url={processed.result_url} theme={null} />}
        />
      ) : null}
      </Reveal>

      <Reveal open={Boolean(processed)}>
      {processed ? (
        <button
          type="button"
          className="btn btn_primary"
          onClick={() => {
            update_organization({ logo_url: processed.result_url }, "logo.update");
            announce("로고를 적용했습니다. 패스와 명찰의 QR 가운데에 표시됩니다.");
          }}
        >
          이 로고 적용하기
        </button>
      ) : null}
      </Reveal>

      <div className="row">
        <div className="qr_box" style={{ width: "9rem", margin: 0 }}>
          <QrCode value="QR-LOGO-PREVIEW-0000000000000000" label="현재 로고가 들어간 QR 미리보기" logo_url={logo_url} />
        </div>
        {logo_url ? (
          <button
            type="button"
            className="btn btn_danger"
            onClick={() => {
              update_organization({ logo_url: null }, "logo.remove");
              announce("로고를 삭제했습니다.");
            }}
          >
            <Icon name="delete" />
            <span>로고 삭제</span>
          </button>
        ) : (
          <p className="muted">현재 로고 없음</p>
        )}
      </div>
    </section>
  );
}

/* ---------------- 앱 아이콘 ---------------- */

function IconSection() {
  const org = use_app_state((s) => s.organization);
  return (
    <section className="card stack" aria-labelledby="icon_heading">
      <h2 id="icon_heading">앱 아이콘 모양</h2>
      <fieldset>
        <legend className="a11y_txt">앱 아이콘 모양 선택</legend>
        <div className="choice_list">
          {ICON_PRESETS.map((preset) => (
            <label key={preset.id} className="choice" style={{ flexDirection: "column", alignItems: "center" }}>
              <span
                aria-hidden="true"
                style={{
                  width: "4.5rem",
                  height: "4.5rem",
                  borderRadius: preset.radius,
                  background: org.logo_url ? "#fff" : org.accessible_bg_hex,
                  color: org.accessible_fg_hex,
                  border: "2px solid var(--border_strong)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  fontWeight: 900,
                  fontSize: "1.5rem",
                }}
              >
                {org.logo_url ? <img src={org.logo_url} alt="" style={{ width: "70%", height: "70%", objectFit: "contain" }} /> : "QR"}
              </span>
              <span className="row" style={{ gap: "0.5rem" }}>
                <input
                  type="radio"
                  name="icon_preset"
                  checked={org.app_icon_preset === preset.id}
                  onChange={() => {
                    update_organization({ app_icon_preset: preset.id }, "icon.update");
                    announce(`앱 아이콘을 ${append_josa(preset.label, "으로/로")} 바꿨습니다.`);
                  }}
                />
                {preset.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="muted">실제 앱 아이콘은 스토어 앱 업데이트 때 반영됩니다.</p>
    </section>
  );
}

/* ---------------- 환영 문구 ---------------- */

function WelcomeSection() {
  const template = use_app_state((s) => s.organization.welcome_template);
  const org_name = use_app_state((s) => s.organization.name);
  const member_noun = use_app_state((s) => s.organization.terminology.member_noun);
  const org_noun = use_app_state((s) => s.organization.terminology.org_noun);

  const update_template = (code: locale_code, value: string) =>
    update_organization({ welcome_template: { ...template, [code]: value } });

  return (
    <section className="card stack" aria-labelledby="welcome_settings_heading">
      <h2 id="welcome_settings_heading">이름과 환영 문구</h2>
      <div className="field">
        <label htmlFor="org_name" className="field_label">
          {org_noun} 이름
        </label>
        <input id="org_name" className="input" value={org_name} onChange={(e) => update_organization({ name: e.target.value })} />
      </div>
      <div className="grid">
        <div className="field">
          <label htmlFor="member_noun" className="field_label">
            출석하는 분 호칭
          </label>
          <input
            id="member_noun"
            className="input"
            value={member_noun}
            onChange={(e) => update_organization({ terminology: { member_noun: e.target.value, org_noun } })}
          />
          <p className="field_hint">예: 방문자, 식구, 회원</p>
        </div>
        <div className="field">
          <label htmlFor="org_noun" className="field_label">
            기관 호칭
          </label>
          <input
            id="org_noun"
            className="input"
            value={org_noun}
            onChange={(e) => update_organization({ terminology: { member_noun, org_noun: e.target.value } })}
          />
        </div>
      </div>
      <p className="muted">환영 문구에서 {"{name}"} 자리에 이름이 들어갑니다. 비우면 기본 문구를 씁니다.</p>
      {SUPPORTED_LOCALES.map((code) => (
        <div className="field" key={code}>
          <label htmlFor={`welcome_${code}`} className="field_label">
            {LOCALE_LABELS[code]}
          </label>
          <input
            id={`welcome_${code}`}
            className="input"
            lang={code}
            placeholder={DEFAULT_WELCOME_TEMPLATE[code]}
            value={template[code] ?? ""}
            aria-describedby={`welcome_preview_${code}`}
            onChange={(e) => update_template(code, e.target.value)}
          />
          <p id={`welcome_preview_${code}`} className="field_hint" lang={code}>
            미리보기: {render_welcome_message(template, code, { name: code === "ko" ? "김민수" : code === "en" ? "Minsu Kim" : code === "fil" ? "Ana Santos" : "金民秀" })}
          </p>
        </div>
      ))}
    </section>
  );
}

/* ---------------- 운영 설정 ---------------- */

function OperationSection() {
  const org = use_app_state((s) => s.organization);
  const [confirm_reset, set_confirm_reset] = useState(false);

  return (
    <section className="card stack" aria-labelledby="operation_heading">
      <h2 id="operation_heading">운영 설정</h2>
      <div className="grid">
        <div className="field">
          <label htmlFor="dup_minutes" className="field_label">
            행사를 지정하지 않았을 때 중복 출석으로 볼 시간 (분)
          </label>
          <input
            id="dup_minutes"
            className="input input_number input_digits_4"
            type="number"
            inputMode="numeric"
            min={0}
            max={1440}
            value={org.duplicate_scan_minutes}
            onChange={(e) => update_organization({ duplicate_scan_minutes: Math.max(0, Math.min(1440, Number(e.target.value) || 0)) })}
          />
        </div>
        <div className="field">
          <label htmlFor="max_passes" className="field_label">
            휴대폰 한 대에 보관할 수 있는 패스 수
          </label>
          <input
            id="max_passes"
            className="input input_number input_digits_2"
            type="number"
            inputMode="numeric"
            min={1}
            max={10}
            value={org.max_passes_per_device}
            aria-describedby="max_passes_hint"
            onChange={(e) => update_organization({ max_passes_per_device: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
          />
          <p id="max_passes_hint" className="field_hint">
            1이면 1인 1기기. 2 이상이면 부부·가족이 휴대폰 하나를 같이 쓸 수 있습니다.
          </p>
        </div>
      </div>
      <button type="button" className="btn btn_danger" style={{ alignSelf: "flex-start" }} onClick={() => set_confirm_reset(true)}>
        데모 데이터 처음 상태로 되돌리기
      </button>
      <ModalDialog
        open={confirm_reset}
        title="데모 데이터를 초기화할까요?"
        on_close={() => set_confirm_reset(false)}
        actions={
          <button
            type="button"
            className="btn btn_danger"
            onClick={() => {
              reset_demo();
              set_confirm_reset(false);
              announce("데모 데이터를 처음 상태로 되돌렸습니다.");
            }}
          >
            초기화
          </button>
        }
      >
        <p>이 브라우저에 저장된 명단·설정·출석 기록이 샘플 데이터로 바뀝니다.</p>
      </ModalDialog>
    </section>
  );
}
