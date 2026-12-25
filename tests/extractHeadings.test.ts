import { extractHeadings, findContentRoot } from '../utils/extractHeadings';

function setBody(markup: string): void {
  document.body.innerHTML = markup;
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue(
    [new DOMRect(0, 0, 100, 24)] as unknown as DOMRectList,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('findContentRoot', () => {
  it('优先选择标题和正文更丰富的文章容器', () => {
    setBody(`
      <main><h2>短内容</h2></main>
      <article><h1>文章标题</h1><h2>第一章</h2><p>${'正文'.repeat(100)}</p></article>
    `);

    expect(findContentRoot(document).tagName).toBe('ARTICLE');
  });

  it('没有正文容器时回退到 body', () => {
    setBody('<section><h1>页面标题</h1></section>');

    expect(findContentRoot(document)).toBe(document.body);
  });
});

describe('extractHeadings', () => {
  it('保留标题层级跳跃并按文档顺序输出', () => {
    setBody(`
      <article>
        <h1>标题</h1>
        <h3>细节</h3>
        <h2>下一章</h2>
      </article>
    `);

    expect(extractHeadings(document).map(({ text, level }) => ({ text, level }))).toEqual([
      { text: '标题', level: 1 },
      { text: '细节', level: 3 },
      { text: '下一章', level: 2 },
    ]);
  });

  it('为重复标题生成不重复的稳定锚点', () => {
    setBody(`
      <article>
        <h2>安装方法</h2>
        <h2>安装方法</h2>
      </article>
    `);

    const headings = extractHeadings(document);
    expect(headings.map(({ id }) => id)).toEqual([
      'article-outline-安装方法',
      'article-outline-安装方法-2',
    ]);
    expect(extractHeadings(document).map(({ id }) => id)).toEqual(
      headings.map(({ id }) => id),
    );
  });

  it('忽略隐藏标题及导航、评论和推荐区域', () => {
    setBody(`
      <nav><h2>站点导航</h2></nav>
      <article>
        <h1>正文标题</h1>
        <h2 hidden>隐藏章节</h2>
        <h2 style="display: none">不可见章节</h2>
        <div style="display: none"><h2>父级隐藏章节</h2></div>
        <div class="comments"><h2>评论</h2></div>
        <aside><h2>相关推荐</h2></aside>
      </article>
    `);

    expect(extractHeadings(document).map(({ text }) => text)).toEqual(['正文标题']);
  });

  it('空页面返回空数组', () => {
    setBody('<article><p>只有正文，没有标题。</p></article>');

    expect(extractHeadings(document)).toEqual([]);
  });
});
