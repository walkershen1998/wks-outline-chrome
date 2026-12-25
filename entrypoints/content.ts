import { OutlinePanel } from '../components/OutlinePanel';
import { extractHeadings } from '../utils/extractHeadings';

const HOST_ID = 'article-outline-extension-root';
const UPDATE_DELAY = 250;

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',

  main() {
    let host = document.getElementById(HOST_ID);
    if (host) return;

    host = document.createElement('div');
    host.id = HOST_ID;
    host.setAttribute('data-article-outline-extension', '');
    document.documentElement.append(host);

    const panel = new OutlinePanel(host);
    let updateTimer: number | undefined;

    const refresh = () => {
      window.clearTimeout(updateTimer);
      updateTimer = window.setTimeout(() => {
        panel.update(extractHeadings(document));
      }, UPDATE_DELAY);
    };

    panel.update(extractHeadings(document));

    const nodeTouchesHeadings = (node: Node): boolean => {
      const element =
        node instanceof HTMLElement ? node : node.parentElement;
      return Boolean(
        element &&
          (element.matches('h1, h2, h3, h4, h5, h6') ||
            element.closest('h1, h2, h3, h4, h5, h6') ||
            element.querySelector('h1, h2, h3, h4, h5, h6')),
      );
    };

    const observer = new MutationObserver((mutations) => {
      const hasRelevantChange = mutations.some((mutation) => {
        if (mutation.type === 'characterData') {
          return nodeTouchesHeadings(mutation.target);
        }

        if (mutation.type === 'attributes') {
          return nodeTouchesHeadings(mutation.target);
        }

        return [...mutation.addedNodes, ...mutation.removedNodes].some(
          nodeTouchesHeadings,
        );
      });

      if (hasRelevantChange) refresh();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden'],
    });

    window.addEventListener(
      'pagehide',
      () => {
        observer.disconnect();
        window.clearTimeout(updateTimer);
        panel.destroy();
      },
      { once: true },
    );
  },
});
