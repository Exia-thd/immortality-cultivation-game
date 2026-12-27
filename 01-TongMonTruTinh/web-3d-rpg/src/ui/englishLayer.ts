import { getLanguage } from '../core/i18n';
import { toEnglish } from '../core/english';

const ATTRIBUTES = ['title', 'placeholder', 'aria-label'];

interface Shown {
  vi: string;
  en: string;
}

/**
 * Turns what the panels write in Vietnamese into English as it appears, and back when the player changes the
 * language. It runs before the browser paints, so the Vietnamese never shows.
 */
export class EnglishLayer {
  private readonly texts = new WeakMap<Node, Shown>();
  private readonly attributes = new WeakMap<Element, Map<string, Shown>>();
  private readonly observer = new MutationObserver((changes) => this.onChanges(changes));
  private active = false;

  constructor(private readonly root: HTMLElement) {}

  /** Follows the chosen language. */
  refresh(): void {
    const english = getLanguage() === 'en';
    if (english === this.active) return;
    this.active = english;
    this.observer.disconnect();
    this.walk(this.root);
    if (english) this.watch();
  }

  private watch(): void {
    this.observer.observe(this.root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  }

  private onChanges(changes: MutationRecord[]): void {
    for (const c of changes) {
      if (c.type === 'characterData') this.text(c.target as Text);
      else if (c.type === 'attributes') this.attribute(c.target as Element, c.attributeName!);
      else c.addedNodes.forEach((n) => this.walk(n));
    }
    // Its own writes are not news.
    this.observer.takeRecords();
  }

  private walk(node: Node): void {
    if (node.nodeType === Node.TEXT_NODE) this.text(node as Text);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (el.tagName === 'STYLE' || el.tagName === 'SCRIPT') return;
    for (const name of ATTRIBUTES) if (el.hasAttribute(name)) this.attribute(el, name);
    el.childNodes.forEach((n) => this.walk(n));
  }

  private next(shown: Shown | undefined, now: string): Shown {
    return shown && (now === shown.en || now === shown.vi) ? shown : { vi: now, en: toEnglish(now) };
  }

  private text(node: Text): void {
    const now = node.data;
    if (!now.trim()) return;
    const shown = this.next(this.texts.get(node), now);
    this.texts.set(node, shown);
    const want = this.active ? shown.en : shown.vi;
    if (want !== now) node.data = want;
  }

  private attribute(el: Element, name: string): void {
    const now = el.getAttribute(name);
    if (!now) return;
    let of = this.attributes.get(el);
    if (!of) this.attributes.set(el, (of = new Map()));
    const shown = this.next(of.get(name), now);
    of.set(name, shown);
    const want = this.active ? shown.en : shown.vi;
    if (want !== now) el.setAttribute(name, want);
  }
}
