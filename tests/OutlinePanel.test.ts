import { OutlinePanel } from '../components/OutlinePanel';
import type { OutlineHeading } from '../utils/extractHeadings';
import {
  COLLAPSED_STORAGE_KEY,
  POSITION_STORAGE_KEY,
  getOutlineCollapsed,
  getOutlinePosition,
  setOutlineCollapsed,
  setOutlinePosition,
} from '../utils/panelState';

type StorageChangeListener = (
  changes: Record<string, { newValue?: unknown; oldValue?: unknown }>,
  areaName: string,
) => void;

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function createStorageMock() {
  const store = new Map<string, unknown>();
  const listeners = new Set<StorageChangeListener>();

  return {
    local: {
      async get(key: string) {
        if (!store.has(key)) return {};
        return { [key]: store.get(key) };
      },
      async set(values: Record<string, unknown>) {
        for (const [key, value] of Object.entries(values)) {
          const oldValue = store.get(key);
          store.set(key, value);
          for (const listener of listeners) {
            listener({ [key]: { oldValue, newValue: value } }, 'local');
          }
        }
      },
      async remove(key: string) {
        const oldValue = store.get(key);
        store.delete(key);
        for (const listener of listeners) {
          listener({ [key]: { oldValue, newValue: undefined } }, 'local');
        }
      },
    },
    onChanged: {
      addListener(listener: StorageChangeListener) {
        listeners.add(listener);
      },
      removeListener(listener: StorageChangeListener) {
        listeners.delete(listener);
      },
    },
    _store: store,
  };
}

function dispatchPointer(
  target: EventTarget,
  type: string,
  clientX: number,
  clientY: number,
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      button: 0,
      clientX,
      clientY,
      pointerId: 1,
      pointerType: 'mouse',
    }),
  );
}

describe('panelState', () => {
  beforeEach(() => {
    vi.stubGlobal('browser', {
      storage: createStorageMock(),
      runtime: {
        getURL: (path: string) =>
          `chrome-extension://test${path.startsWith('/') ? path : `/${path}`}`,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('默认展开', async () => {
    await expect(getOutlineCollapsed()).resolves.toBe(false);
  });

  it('读写收起状态', async () => {
    await setOutlineCollapsed(true);
    await expect(getOutlineCollapsed()).resolves.toBe(true);
  });

  it('读写图标位置（right 锚定）', async () => {
    await expect(getOutlinePosition()).resolves.toBeNull();
    await setOutlinePosition({ top: 120, right: 24 });
    await expect(getOutlinePosition()).resolves.toEqual({ top: 120, right: 24 });
  });

  it('丢弃旧版 left 坐标并回退默认靠右', async () => {
    await browser.storage.local.set({
      [POSITION_STORAGE_KEY]: { top: 100, left: 8 },
    });
    await expect(getOutlinePosition()).resolves.toBeNull();
    expect((await browser.storage.local.get(POSITION_STORAGE_KEY))[POSITION_STORAGE_KEY]).toBeUndefined();
  });
});

describe('OutlinePanel', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <h1 id="intro">介绍</h1>
      <h3 id="details">详细说明</h3>
      <div id="host"></div>
    `;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.animate = vi.fn(() => ({}) as Animation);
    HTMLElement.prototype.setPointerCapture = vi.fn();
    HTMLElement.prototype.releasePointerCapture = vi.fn();
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
      [new DOMRect(0, 0, 100, 24)] as unknown as DOMRectList,
    );
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
    vi.stubGlobal('browser', {
      storage: createStorageMock(),
      runtime: {
        getURL: (path: string) =>
          `chrome-extension://test${path.startsWith('/') ? path : `/${path}`}`,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('按标题层级渲染，并支持折叠侧栏', async () => {
    const host = document.querySelector<HTMLElement>('#host');
    const elements = Array.from(document.querySelectorAll<HTMLElement>('h1, h3'));
    expect(host).not.toBeNull();

    const headings: OutlineHeading[] = [
      { id: 'intro', text: '介绍', level: 1, element: elements[0]! },
      { id: 'details', text: '详细说明', level: 3, element: elements[1]! },
    ];
    const panel = new OutlinePanel(host!);
    panel.update(headings);
    await flushPromises();

    const links = host!.shadowRoot!.querySelectorAll<HTMLElement>('.outline-link');
    expect(Array.from(links).map((link) => link.textContent)).toEqual([
      '介绍',
      '详细说明',
    ]);
    expect(links[1]!.parentElement!.style.getPropertyValue('--outline-depth')).toBe('2');

    const collapseButton =
      host!.shadowRoot!.querySelector<HTMLButtonElement>('.collapse-button')!;
    const expandButton =
      host!.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;

    collapseButton.click();
    await flushPromises();

    expect(host!.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.hidden).toBe(true);
    expect(expandButton.hidden).toBe(false);
    expect(expandButton.querySelector('img')!.getAttribute('src')).toBe(
      'chrome-extension://test/icon/128.png',
    );
    await expect(getOutlineCollapsed()).resolves.toBe(true);

    expandButton.click();
    await flushPromises();

    expect(host!.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.hidden).toBe(false);
    expect(expandButton.hidden).toBe(true);
    await expect(getOutlineCollapsed()).resolves.toBe(false);

    panel.destroy();
  });

  it('跨标签同步收起状态', async () => {
    const host = document.querySelector<HTMLElement>('#host')!;
    const panel = new OutlinePanel(host);
    await flushPromises();

    await setOutlineCollapsed(true);
    await flushPromises();

    expect(host.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.hidden).toBe(true);
    expect(host.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!.hidden).toBe(
      false,
    );
    expect(
      (await browser.storage.local.get(COLLAPSED_STORAGE_KEY))[COLLAPSED_STORAGE_KEY],
    ).toBe(true);

    panel.destroy();
  });

  it('无自定义位置时收起仍靠右，不写 left 像素', async () => {
    const host = document.querySelector<HTMLElement>('#host')!;
    const panel = new OutlinePanel(host);
    await flushPromises();

    const expandButton =
      host.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;
    const outlinePanel =
      host.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!;

    host.shadowRoot!.querySelector<HTMLButtonElement>('.collapse-button')!.click();
    await flushPromises();

    expect(expandButton.hidden).toBe(false);
    expect(expandButton.style.left).toBe('');
    expect(expandButton.style.top).toBe('');
    expect(expandButton.style.right).toBe('');
    expect(outlinePanel.style.left).toBe('');
    expect(outlinePanel.style.top).toBe('');

    panel.destroy();
  });

  it('旧 left 位置不会让收起图标跑到左侧', async () => {
    await browser.storage.local.set({
      [POSITION_STORAGE_KEY]: { top: 100, left: 8 },
    });

    const host = document.querySelector<HTMLElement>('#host')!;
    const panel = new OutlinePanel(host);
    await flushPromises();

    host.shadowRoot!.querySelector<HTMLButtonElement>('.collapse-button')!.click();
    await flushPromises();

    const expandButton =
      host.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;
    expect(expandButton.style.left).toBe('');
    expect(expandButton.style.right).toBe('');
    await expect(getOutlinePosition()).resolves.toBeNull();

    panel.destroy();
  });

  it('拖动图标后保存 right 位置，纯点击仍可展开', async () => {
    const host = document.querySelector<HTMLElement>('#host')!;
    const panel = new OutlinePanel(host);
    await flushPromises();

    await setOutlinePosition({ top: 100, right: 200 });
    await flushPromises();

    const collapseButton =
      host.shadowRoot!.querySelector<HTMLButtonElement>('.collapse-button')!;
    const expandButton =
      host.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;

    collapseButton.click();
    await flushPromises();

    expect(expandButton.style.right).toBe('200px');
    expect(expandButton.style.left).toBe('auto');

    dispatchPointer(expandButton, 'pointerdown', 1000, 100);
    dispatchPointer(window, 'pointermove', 1080, 160);
    dispatchPointer(window, 'pointerup', 1080, 160);
    await flushPromises();

    // 向右拖 80px => right 从 200 变为 120
    expect(expandButton.style.right).toBe('120px');
    expect(expandButton.style.top).toBe('160px');
    await expect(getOutlinePosition()).resolves.toEqual({ top: 160, right: 120 });
    expect(host.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.hidden).toBe(true);

    expandButton.click();
    expandButton.click();
    await flushPromises();
    expect(host.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.hidden).toBe(false);
    expect(host.shadowRoot!.querySelector<HTMLElement>('.outline-panel')!.style.right).toBe(
      '120px',
    );

    panel.destroy();
  });

  it('点击大纲后平滑定位并更新地址锚点', () => {
    const host = document.querySelector<HTMLElement>('#host')!;
    const headingElement = document.querySelector<HTMLElement>('#details')!;
    const panel = new OutlinePanel(host);
    panel.update([
      {
        id: 'details',
        text: '详细说明',
        level: 3,
        element: headingElement,
      },
    ]);

    host.shadowRoot!.querySelector<HTMLButtonElement>('.outline-link')!.click();

    expect(headingElement.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });
    expect(headingElement.animate).toHaveBeenCalled();
    expect(window.location.hash).toBe('#details');

    panel.destroy();
  });
});
