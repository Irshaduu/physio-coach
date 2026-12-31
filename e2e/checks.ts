import { expect, type Page } from '@playwright/test';

/** Phones with the bars of their browser, folded and held sideways, tablets, low and large windows. */
export const SIZES = [
  [280, 653],
  [320, 454],
  [354, 498],
  [320, 568],
  [360, 640],
  [390, 664],
  [390, 844],
  [412, 915],
  [568, 320],
  [640, 290],
  [640, 360],
  [844, 390],
  [900, 560],
  [768, 954],
  [820, 1180],
  [1024, 1366],
  [1024, 768],
  [1000, 500],
  [1280, 595],
  [1366, 625],
  [1366, 768],
  [1920, 1080],
] as const;

/** From now on it goes on only when the test says so. */
export async function holdClock(page: Page): Promise<void> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
}

/**
 * Waits until nothing moves or fades any more. Before that, everything has its old size or colour.
 * With calm pictures each change still takes one moment, and what lies inside changes after it.
 */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (let round = 0; round < 100; round++) {
      const moving = document.getAnimations();
      if (!moving.length) return;
      await Promise.allSettled(moving.map((each) => each.finished));
    }
  });
}

export async function resize(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  const isThere = ([width, height]: number[]) =>
    matchMedia(`(width: ${width}px) and (height: ${height}px)`).matches;
  await expect.poll(() => page.evaluate(isThere, [width, height])).toBe(true);
  await settled(page);
}

export async function lightLook(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
  });
  await settled(page);
}

/** Text twice as large, as people set it on their phone. */
export async function largeText(page: Page): Promise<void> {
  const phone = await page.context().newCDPSession(page);
  await phone.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 32 } });
  await settled(page);
}

/**
 * Runs in the page and tells what a person could not read or press there. Everything to press is at
 * least 48 px (axe asks for 24, and counts what is scrolled behind the tabs), no text is cut off,
 * no word breaks in the middle, nothing sticks out at the side, nothing lies on top of something else,
 * and the `main` buttons are in sight at once. Only what has one of the `short` texts in it may be
 * shortened: a name that somebody typed. With `large` text long words have to break somewhere.
 */
type Words = { short: string[]; main: string[]; large?: boolean };
export function whatIsWrong({ short, main, large }: Words): string[] {
  const found = new Set<string>();
  const page = document.documentElement;
  const root = document.querySelector('dialog[open]') ?? document.body;
  // In a phone's browser something hidden that sticks out makes the whole page wider, and smaller.
  const wide = Math.max(innerWidth, page.scrollWidth);
  if (wide > page.clientWidth) found.add(`the page is ${wide} px wide`);

  type Box = { left: number; right: number; top: number; bottom: number };
  const isOutside = ({ left, right }: Box) => left < -1 || right > page.clientWidth + 1;
  const parentsOf = (element: Element) => {
    const all: Element[] = [];
    for (let each: Element | null = element; each && each !== document.body; ) {
      all.push(each);
      each = each.parentElement;
    }
    return all;
  };
  const scrolls = (each: Element) => /auto|scroll/.test(getComputedStyle(each).overflowX);
  /** What can be seen of it now: the edges of the parts that scroll hide the rest. */
  const seen = (box: Box, parents: Element[]): Box =>
    parents
      .filter(scrolls)
      .map((each) => each.getBoundingClientRect())
      .reduce(
        ({ left, right, top, bottom }, edge) => ({
          left: Math.max(left, edge.left),
          right: Math.min(right, edge.right),
          top: Math.max(top, edge.top),
          bottom: Math.min(bottom, edge.bottom),
        }),
        box,
      );
  /** The part that stays at the bottom while the page scrolls behind it, on purpose. */
  const footOf = (element: Element) =>
    parentsOf(element).find((each) => {
      const { position, bottom } = getComputedStyle(each);
      return position === 'sticky' && bottom !== 'auto';
    });

  const controls: { of: Element; name: string; box: Box; foot?: Element }[] = [];
  const WHAT = 'button, a, input, select, textarea, summary, [role=slider]';
  for (const each of root.querySelectorAll(WHAT)) {
    if (each.matches('[aria-hidden=true]')) continue; // the coach on the map lies behind the names
    const hidden = each.matches('.sr-only, [type=checkbox], [type=radio]');
    const of = (hidden && each.closest('label')) || each; // the label is what people press
    const box = of.getBoundingClientRect();
    if (!box.width || !of.checkVisibility({ visibilityProperty: true })) continue;
    const name = (each.getAttribute('aria-label') ?? of.textContent ?? '').trim() || each.id;
    if (box.width < 47.5 || box.height < 47.5) {
      found.add(`"${name}" is only ${Math.round(box.width)} x ${Math.round(box.height)}`);
    }
    const parents = parentsOf(of);
    if (isOutside(box) && !parents.some(scrolls)) found.add(`"${name}" is partly outside`);
    controls.push({ of, name, box: seen(box, parents), foot: footOf(of) });
  }

  for (const name of main) {
    const isFree = ({ of, box: { left, right, top, bottom } }: (typeof controls)[number]) =>
      top >= 0 &&
      bottom <= innerHeight &&
      [top + 4, (top + bottom) / 2, bottom - 4].every((y) =>
        of.contains(document.elementFromPoint((left + right) / 2, y)),
      );
    const named = controls.filter((each) => each.name.startsWith(name));
    if (!named.some(isFree)) found.add(`"${name}" is not in sight`);
  }

  const lines: { of: Element; text: string; box: Box; foot?: Element }[] = [];
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode() as Text | null; node; node = texts.nextNode() as Text | null) {
    const text = node.textContent?.trim() ?? '';
    const of = node.parentElement as Element;
    if (!text || of.closest('.old-browser, select')) continue;
    if (!of.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const parents = parentsOf(of);
    if (parents.some((each) => getComputedStyle(each).clipPath !== 'none')) continue; // only heard
    const isShort = short.some((each) => text.includes(each) || each.includes(text));
    const words = document.createRange();
    for (const { 0: word, index } of large || isShort ? [] : node.data.matchAll(/[^\s-]+/g)) {
      words.setStart(node, index);
      words.setEnd(node, index + word.length);
      const rows = new Set([...words.getClientRects()].map(({ top }) => Math.round(top)));
      if (rows.size > 1) found.add(`"${word}" breaks in the middle`);
    }
    words.selectNodeContents(node);
    for (const { left, right, top, bottom, width } of words.getClientRects()) {
      if (width <= 1) continue;
      // Only the middle of a line: tall letters may reach into the line above.
      const box = { left, right, top: top * 0.7 + bottom * 0.3, bottom: top * 0.3 + bottom * 0.7 };
      const row = parents.findIndex(scrolls);
      const cut = parents.slice(0, row < 0 ? undefined : row).some((each) => {
        const { overflowX } = getComputedStyle(each);
        const edge = each.getBoundingClientRect();
        const { left, right, top, bottom } = box;
        const away = left < edge.left - 1 || right > edge.right + 1;
        return overflowX !== 'visible' && (away || top < edge.top || bottom > edge.bottom);
      });
      if (cut && !isShort) found.add(`"${text}" is cut off`);
      if (row < 0 && isOutside(box)) found.add(`"${text}" is partly outside`);
      const isPicture = of.parentElement?.matches('.stage'); // the letter of an exercise
      if (!cut && !isPicture) lines.push({ of, text, box: seen(box, parents), foot: footOf(of) });
    }
  }

  const meet = (one: Box, other: Box) =>
    Math.min(one.right, other.right) - Math.max(one.left, other.left) > 1 &&
    Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 1;
  for (const [index, line] of lines.entries()) {
    for (const other of [...lines.slice(index + 1), ...controls]) {
      if (other.of.matches('input')) continue; // the unit beside a number
      if (line.foot !== other.foot || !meet(line.box, other.box)) continue;
      if (line.of.contains(other.of) || other.of.contains(line.of)) continue;
      found.add(`"${line.text}" and "${'text' in other ? other.text : other.name}" overlap`);
    }
  }
  return [...found];
}

/**
 * Runs in the page of an app with letters of its own. What is written there in Latin letters is English,
 * and has to say so, or a screen reader takes the wrong voice. `typed`: what somebody wrote themselves.
 */
export function unmarkedEnglish(typed: string[]): string[] {
  const found = new Set<string>();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const words = node.textContent?.trim() ?? '';
    const of = node.parentElement as Element;
    if (!/[a-z]/i.test(words) || of.closest('script, style')) continue;
    if (of.closest('[lang]') !== document.documentElement) continue; // or it names another language
    if (!typed.some((each) => words.includes(each)))
      found.add(`"${words}" is not marked as English`);
  }
  return [...found];
}
