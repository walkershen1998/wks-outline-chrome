import styles from '../assets/outline.css?inline';
import {
  isHeadingVisible,
  type OutlineHeading,
} from '../utils/extractHeadings';
import { t } from '../utils/i18n';
import {
  getOutlineCollapsed,
  getOutlinePosition,
  setOutlineCollapsed,
  setOutlinePosition,
  watchOutlineCollapsed,
  watchOutlinePosition,
  type OutlinePosition,
} from '../utils/panelState';

const DRAG_THRESHOLD = 5;
const ICON_SIZE = 34;
const PANEL_WIDTH = 300;
const VIEWPORT_MARGIN = 8;

export class OutlinePanel {
  private readonly shadowRoot: ShadowRoot;
  private readonly panel: HTMLElement;
  private readonly expandButton: HTMLButtonElement;
  private headings: OutlineHeading[] = [];
  private activeId = '';
  private scrollFrame = 0;
  private collapsed = false;
  private stateEpoch = 0;
  private position: OutlinePosition | null = null;
  private dragging = false;
  private didDrag = false;
  private dragOrigin = { pointerX: 0, pointerY: 0, right: 0, top: 0 };
  private readonly unwatchCollapsed: () => void;
  private readonly unwatchPosition: () => void;

  constructor(host: HTMLElement) {
    this.shadowRoot = host.attachShadow({ mode: 'open' });

    const iconUrl = this.resolveIconUrl();
    this.shadowRoot.innerHTML = `
      <style>${styles}</style>
      <button class="expand-button" type="button" aria-label="${t('expandOutline')}" hidden>
        <img class="expand-icon" src="${iconUrl}" alt="" width="20" height="20" draggable="false" />
      </button>
      <section class="outline-panel" aria-label="${t('outlineTitle')}">
        <header class="outline-header">
          <span class="outline-title">${t('outlineTitle')}</span>
          <button class="collapse-button" type="button" aria-label="${t('collapseOutline')}" aria-expanded="true">
            <span aria-hidden="true">›</span>
          </button>
        </header>
        <nav class="outline-content" aria-label="${t('outlineSections')}">
          <ol class="outline-list"></ol>
          <p class="empty-message">${t('emptyMessage')}</p>
        </nav>
      </section>
    `;

    const panel = this.shadowRoot.querySelector<HTMLElement>('.outline-panel');
    const expandButton =
      this.shadowRoot.querySelector<HTMLButtonElement>('.expand-button');
    if (!panel || !expandButton) {
      throw new Error(t('panelCreateError'));
    }
    this.panel = panel;
    this.expandButton = expandButton;

    this.shadowRoot
      .querySelector<HTMLButtonElement>('.collapse-button')
      ?.addEventListener('click', () => void this.setCollapsed(true));
    this.expandButton.addEventListener('pointerdown', this.onPointerDown);
    this.expandButton.addEventListener('click', this.onExpandClick);
    window.addEventListener('scroll', this.handleScroll, { passive: true });
    window.addEventListener('resize', this.handleResize);

    this.unwatchCollapsed = watchOutlineCollapsed((collapsed) => {
      this.stateEpoch += 1;
      this.applyCollapsed(collapsed);
    });
    this.unwatchPosition = watchOutlinePosition((position) => {
      this.applyPosition(position);
    });

    void getOutlineCollapsed().then((collapsed) => {
      if (this.stateEpoch === 0) {
        this.applyCollapsed(collapsed);
      }
    });
    void getOutlinePosition().then((position) => {
      this.applyPosition(position);
    });
  }

  update(headings: OutlineHeading[]): void {
    this.headings = headings;
    const list = this.shadowRoot.querySelector<HTMLOListElement>('.outline-list');
    const empty = this.shadowRoot.querySelector<HTMLElement>('.empty-message');
    if (!list || !empty) return;

    list.replaceChildren();
    empty.hidden = headings.length > 0;
    const minimumLevel = Math.min(...headings.map((heading) => heading.level), 6);

    headings.forEach((heading) => {
      const item = document.createElement('li');
      item.style.setProperty('--outline-depth', String(heading.level - minimumLevel));

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'outline-link';
      button.dataset.headingId = heading.id;
      button.textContent = heading.text;
      button.title = heading.text;
      button.addEventListener('click', () => this.navigateTo(heading));

      item.append(button);
      list.append(item);
    });

    this.updateActiveHeading();
  }

  destroy(): void {
    window.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    cancelAnimationFrame(this.scrollFrame);
    this.unwatchCollapsed();
    this.unwatchPosition();
  }

  private async setCollapsed(collapsed: boolean): Promise<void> {
    this.stateEpoch += 1;
    this.applyCollapsed(collapsed);
    await setOutlineCollapsed(collapsed);
  }

  private applyCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.panel.classList.toggle('is-collapsed', collapsed);
    this.panel.hidden = collapsed;
    this.expandButton.hidden = !collapsed;
    this.applyPosition(this.position);

    const button = this.shadowRoot.querySelector<HTMLButtonElement>('.collapse-button');
    button?.setAttribute('aria-expanded', String(!collapsed));
    button?.setAttribute(
      'aria-label',
      collapsed ? t('expandOutline') : t('collapseOutline'),
    );
  }

  private clearCustomPositionStyles(): void {
    for (const element of [this.expandButton, this.panel]) {
      element.style.top = '';
      element.style.left = '';
      element.style.right = '';
    }
  }

  private clampPosition(
    position: OutlinePosition,
    width: number,
    height: number,
  ): OutlinePosition {
    const maxRight = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
    return {
      top: Math.min(Math.max(VIEWPORT_MARGIN, position.top), maxTop),
      right: Math.min(Math.max(VIEWPORT_MARGIN, position.right), maxRight),
    };
  }

  private applyPosition(position: OutlinePosition | null): void {
    if (!position) {
      this.position = null;
      this.clearCustomPositionStyles();
      return;
    }

    const width = this.collapsed ? ICON_SIZE : Math.min(PANEL_WIDTH, window.innerWidth - 32);
    const height = this.collapsed ? ICON_SIZE : Math.min(window.innerHeight * 0.64, 480);
    const next = this.clampPosition(position, width, height);
    this.position = next;

    for (const element of [this.expandButton, this.panel]) {
      element.style.top = `${next.top}px`;
      element.style.right = `${next.right}px`;
      element.style.left = 'auto';
    }
  }

  private currentDragOrigin(): OutlinePosition {
    if (this.position) return this.position;

    const rect = this.expandButton.getBoundingClientRect();
    return {
      top: Math.round(rect.top),
      right: Math.round(window.innerWidth - rect.right),
    };
  }

  private readonly onExpandClick = (): void => {
    void this.setCollapsed(false);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.collapsed) return;

    this.dragging = true;
    this.didDrag = false;
    const current = this.currentDragOrigin();
    this.dragOrigin = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      right: current.right,
      top: current.top,
    };
    this.expandButton.classList.add('is-dragging');
    this.expandButton.setPointerCapture(event.pointerId);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.dragging) return;

    const deltaX = event.clientX - this.dragOrigin.pointerX;
    const deltaY = event.clientY - this.dragOrigin.pointerY;
    if (!this.didDrag && Math.hypot(deltaX, deltaY) < DRAG_THRESHOLD) return;

    this.didDrag = true;
    // 向右拖动时 right 减小。
    this.applyPosition({
      right: this.dragOrigin.right - deltaX,
      top: this.dragOrigin.top + deltaY,
    });
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.dragging) return;

    this.dragging = false;
    this.expandButton.classList.remove('is-dragging');
    try {
      this.expandButton.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    if (this.didDrag && this.position) {
      const suppressClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopImmediatePropagation();
        this.expandButton.removeEventListener('click', suppressClick, true);
      };
      this.expandButton.addEventListener('click', suppressClick, {
        capture: true,
        once: true,
      });
      void setOutlinePosition(this.position);
      this.didDrag = false;
    }
  };

  private readonly handleResize = (): void => {
    this.applyPosition(this.position);
  };

  private resolveIconUrl(): string {
    try {
      return browser.runtime.getURL('/icon/128.png');
    } catch {
      return '';
    }
  }

  private readonly handleScroll = (): void => {
    cancelAnimationFrame(this.scrollFrame);
    this.scrollFrame = requestAnimationFrame(() => this.updateActiveHeading());
  };

  private updateActiveHeading(): void {
    if (this.headings.length === 0 || this.collapsed) return;

    const offset = 120;
    let current = this.headings[0];
    for (const heading of this.headings) {
      if (heading.element.getBoundingClientRect().top <= offset) {
        current = heading;
      } else {
        break;
      }
    }

    if (!current || current.id === this.activeId) return;
    this.activeId = current.id;

    this.shadowRoot.querySelectorAll<HTMLElement>('.outline-link').forEach((link) => {
      const isActive = link.dataset.headingId === current.id;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  private navigateTo(heading: OutlineHeading): void {
    const target = this.resolveHeadingElement(heading);
    if (!target) return;

    heading.element = target;
    const previousScrollMargin = target.style.scrollMarginTop;
    target.style.scrollMarginTop = '96px';
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      target.style.scrollMarginTop = previousScrollMargin;
    }, 1_200);

    try {
      history.replaceState(null, '', `#${encodeURIComponent(heading.id)}`);
    } catch {
      // 某些受限页面不允许修改地址，定位功能仍可正常使用。
    }

    target.animate(
      [
        { backgroundColor: 'rgba(37, 99, 235, 0.22)' },
        { backgroundColor: 'transparent' },
      ],
      { duration: 1_400, easing: 'ease-out' },
    );
  }

  private resolveHeadingElement(heading: OutlineHeading): HTMLElement | null {
    if (heading.element.isConnected && isHeadingVisible(heading.element)) {
      return heading.element;
    }

    const byId = document.getElementById(heading.id);
    if (byId && isHeadingVisible(byId)) {
      return byId;
    }

    const replacement = Array.from(
      document.querySelectorAll<HTMLElement>(`h${heading.level}`),
    ).find(
      (element) =>
        element.textContent?.trim() === heading.text && isHeadingVisible(element),
    );

    if (replacement) {
      replacement.id = heading.id;
    }
    return replacement ?? null;
  }
}
