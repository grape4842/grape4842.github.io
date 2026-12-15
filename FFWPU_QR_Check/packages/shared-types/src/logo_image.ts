/**
 * 로고 배경 투명화 + 투명 여백 자동 크롭 (환경 독립 순수 함수).
 * 브라우저에서는 canvas의 ImageData를, 서버에서는 sharp 등의 raw RGBA 버퍼를 넘기면 된다.
 *
 * 레퍼런스 HTML과의 차이
 * - 배경색은 네 모서리 표본으로 판단 (좌상단 1픽셀 X)
 * - 가장자리와 '연결된' 배경만 지우는 flood fill → 로고 안쪽의 흰 글자·테두리는 보존
 * - 경계 픽셀은 알파를 부드럽게 줄여 계단 현상 완화
 * - 이미 투명 배경이면 투명화는 건너뛰고 크롭만 수행
 */

export interface rgba_image {
  width: number;
  height: number;
  /** RGBA 순서, 길이 = width * height * 4 */
  data: Uint8ClampedArray;
}

export interface trim_bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface logo_process_options {
  /** 이 거리 미만이면 배경으로 보고 완전히 투명화 (RGB 유클리드 거리) */
  tolerance?: number;
  /** tolerance ~ soft_tolerance 사이 경계 픽셀은 반투명 처리 */
  soft_tolerance?: number;
  /** 크롭 시 이 값 이하 알파는 빈 공간으로 간주 */
  alpha_threshold?: number;
  /** 크롭 후 사방에 남길 투명 여백(px) */
  padding?: number;
}

export interface logo_process_result {
  image: rgba_image;
  background_removed: boolean;
  bounds: trim_bounds | null;
}

const DEFAULTS = { tolerance: 42, soft_tolerance: 72, alpha_threshold: 20, padding: 0 } as const;

function color_distance(data: Uint8ClampedArray, index: number, r: number, g: number, b: number): number {
  return Math.hypot((data[index] ?? 0) - r, (data[index + 1] ?? 0) - g, (data[index + 2] ?? 0) - b);
}

/** 네 모서리 픽셀 평균 색과, 모서리가 이미 투명인지 여부 */
export function sample_corner_background(image: rgba_image): { r: number; g: number; b: number; transparent: boolean } {
  const { width, height, data } = image;
  const corners = [0, width - 1, (height - 1) * width, height * width - 1].map((p) => p * 4);
  let r = 0;
  let g = 0;
  let b = 0;
  let transparent_count = 0;
  for (const i of corners) {
    r += data[i] ?? 0;
    g += data[i + 1] ?? 0;
    b += data[i + 2] ?? 0;
    if ((data[i + 3] ?? 0) < 20) transparent_count += 1;
  }
  return { r: r / 4, g: g / 4, b: b / 4, transparent: transparent_count >= 3 };
}

/** 가장자리에서 시작하는 flood fill로 배경을 투명화한다. 원본을 수정하지 않고 복사본 반환. */
export function remove_edge_background(image: rgba_image, options: logo_process_options = {}): rgba_image {
  const tolerance = options.tolerance ?? DEFAULTS.tolerance;
  const soft = Math.max(tolerance, options.soft_tolerance ?? DEFAULTS.soft_tolerance);
  const { width, height } = image;
  const data = new Uint8ClampedArray(image.data);
  const bg = sample_corner_background(image);

  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const try_visit = (pixel: number) => {
    if (visited[pixel]) return;
    visited[pixel] = 1;
    const index = pixel * 4;
    const distance = color_distance(data, index, bg.r, bg.g, bg.b);
    if (distance < tolerance) {
      data[index + 3] = 0;
      queue[tail++] = pixel;
    } else if (distance < soft) {
      // 경계: 배경에 가까울수록 더 투명하게. 더 퍼지지는 않는다.
      const keep = (distance - tolerance) / (soft - tolerance);
      data[index + 3] = Math.round((data[index + 3] ?? 255) * keep);
    }
  };

  for (let x = 0; x < width; x += 1) {
    try_visit(x);
    try_visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    try_visit(y * width);
    try_visit(y * width + width - 1);
  }

  while (head < tail) {
    const pixel = queue[head++] ?? 0;
    const x = pixel % width;
    const y = (pixel - x) / width;
    if (x > 0) try_visit(pixel - 1);
    if (x < width - 1) try_visit(pixel + 1);
    if (y > 0) try_visit(pixel - width);
    if (y < height - 1) try_visit(pixel + width);
  }

  return { width, height, data };
}

/** 알파가 threshold를 넘는 픽셀을 모두 감싸는 최소 사각형. 전부 투명하면 null. */
export function get_trim_bounds(image: rgba_image, alpha_threshold: number = DEFAULTS.alpha_threshold): trim_bounds | null {
  const { width, height, data } = image;
  let min_x = width;
  let min_y = height;
  let max_x = -1;
  let max_y = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) > alpha_threshold) {
        if (x < min_x) min_x = x;
        if (x > max_x) max_x = x;
        if (y < min_y) min_y = y;
        if (y > max_y) max_y = y;
      }
    }
  }
  if (max_x < min_x || max_y < min_y) return null;
  return { x: min_x, y: min_y, width: max_x - min_x + 1, height: max_y - min_y + 1 };
}

/** bounds 영역을 잘라내고 사방에 padding(투명)을 더한 새 이미지 */
export function crop_image(image: rgba_image, bounds: trim_bounds, padding = 0): rgba_image {
  const width = bounds.width + padding * 2;
  const height = bounds.height + padding * 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < bounds.height; y += 1) {
    const source_start = ((bounds.y + y) * image.width + bounds.x) * 4;
    const row = image.data.subarray(source_start, source_start + bounds.width * 4);
    data.set(row, ((y + padding) * width + padding) * 4);
  }
  return { width, height, data };
}

/** 투명화 → 크롭 일괄 처리 */
export function process_logo(image: rgba_image, options: logo_process_options = {}): logo_process_result {
  const already_transparent = sample_corner_background(image).transparent;
  const cleaned = already_transparent ? image : remove_edge_background(image, options);
  const bounds = get_trim_bounds(cleaned, options.alpha_threshold ?? DEFAULTS.alpha_threshold);
  if (!bounds) return { image: cleaned, background_removed: !already_transparent, bounds: null };
  return {
    image: crop_image(cleaned, bounds, options.padding ?? DEFAULTS.padding),
    background_removed: !already_transparent,
    bounds,
  };
}

/** 처리 전 축소 크기 계산 (긴 변 max_side 이하, 비율 유지) */
export function fit_within(width: number, height: number, max_side = 1024): { width: number; height: number } {
  const scale = Math.min(1, max_side / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * QR 중앙 로고 최대 한 변 비율.
 * Level H(약 30% 복원)라도 로고는 QR 면적의 약 9%(한 변 30%) 이내로 제한한다.
 */
export const QR_LOGO_MAX_SIDE_RATIO = 0.3;
