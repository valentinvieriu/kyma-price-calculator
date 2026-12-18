import { setLocale } from '../utils/format';

// Tests assert on one locale, whatever the machine running them uses.
setLocale('de-DE');

// jsdom has no layout or browser top layer for UI5 popups.
if (typeof document !== 'undefined') {
  window.matchMedia ??= (media) => ({
    media,
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => true,
  });
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
  Element.prototype.getAnimations = () => [];
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.checkVisibility = () => true;
  document.elementFromPoint = () => null;
  document.elementsFromPoint = () => [];
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // Load the bundled locale data for step inputs and date pickers offline.
  await import('@ui5/webcomponents/dist/Assets-node.js');
  await import('@ui5/webcomponents-icons/dist/AllIcons-node.js');
}
