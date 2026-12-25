export const COLLAPSED_STORAGE_KEY = 'outlineCollapsed';
export const POSITION_STORAGE_KEY = 'outlinePosition';

export interface OutlinePosition {
  top: number;
  right: number;
}

const DEFAULT_COLLAPSED = false;

function isOutlinePosition(value: unknown): value is OutlinePosition {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return Number.isFinite(candidate.top) && Number.isFinite(candidate.right);
}

function isLegacyLeftPosition(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    Number.isFinite(candidate.top) &&
    Number.isFinite(candidate.left) &&
    !Number.isFinite(candidate.right)
  );
}

export async function getOutlineCollapsed(): Promise<boolean> {
  try {
    const result = await browser.storage.local.get(COLLAPSED_STORAGE_KEY);
    const value = result[COLLAPSED_STORAGE_KEY];
    return typeof value === 'boolean' ? value : DEFAULT_COLLAPSED;
  } catch {
    return DEFAULT_COLLAPSED;
  }
}

export async function setOutlineCollapsed(collapsed: boolean): Promise<void> {
  try {
    await browser.storage.local.set({ [COLLAPSED_STORAGE_KEY]: collapsed });
  } catch {
    // 存储不可用时仍允许本页切换 UI。
  }
}

export function watchOutlineCollapsed(
  onChange: (collapsed: boolean) => void,
): () => void {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
    changes,
    areaName,
  ) => {
    if (areaName !== 'local' || !(COLLAPSED_STORAGE_KEY in changes)) return;
    const next = changes[COLLAPSED_STORAGE_KEY]?.newValue;
    onChange(typeof next === 'boolean' ? next : DEFAULT_COLLAPSED);
  };

  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}

export async function getOutlinePosition(): Promise<OutlinePosition | null> {
  try {
    const result = await browser.storage.local.get(POSITION_STORAGE_KEY);
    const value = result[POSITION_STORAGE_KEY];

    if (isOutlinePosition(value)) {
      return value;
    }

    // 丢弃旧版 left 坐标，回退默认靠右。
    if (isLegacyLeftPosition(value)) {
      await browser.storage.local.remove(POSITION_STORAGE_KEY);
    }
    return null;
  } catch {
    return null;
  }
}

export async function setOutlinePosition(position: OutlinePosition): Promise<void> {
  try {
    await browser.storage.local.set({ [POSITION_STORAGE_KEY]: position });
  } catch {
    // 存储不可用时仍允许本页拖动。
  }
}

export function watchOutlinePosition(
  onChange: (position: OutlinePosition | null) => void,
): () => void {
  const listener: Parameters<typeof browser.storage.onChanged.addListener>[0] = (
    changes,
    areaName,
  ) => {
    if (areaName !== 'local' || !(POSITION_STORAGE_KEY in changes)) return;
    const next = changes[POSITION_STORAGE_KEY]?.newValue;
    onChange(isOutlinePosition(next) ? next : null);
  };

  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
