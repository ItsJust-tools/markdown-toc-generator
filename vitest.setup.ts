import '@testing-library/jest-dom/vitest';

// Prevent jsdom navigation errors from anchor clicks in export tests
const originalClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
  if (this.href?.startsWith('blob:')) {
    return;
  }
  return originalClick.call(this);
};

// The export pipeline calls URL.createObjectURL(blob) to hand a rendered
// image to <img> for measurement. jsdom 31 implements those methods, but in
// the vitest jsdom environment the Blob passed in is a Node Blob, so jsdom's
// own implementation throws ("Vitest cannot read the bytes of a jsdom Blob").
// The export tests stub the whole canvas/Image/toBlob plumbing, so the fake
// object URLs are never fetched — unconditionally replace the methods with
// harmless stand-ins returning unique blob: URLs.
let objectUrlCounter = 0;
const createdObjectUrls = new Set<string>();
Object.defineProperty(URL, 'createObjectURL', {
  value: (): string => {
    objectUrlCounter += 1;
    const url = `blob:mock-object-url/${objectUrlCounter}`;
    createdObjectUrls.add(url);
    return url;
  },
  writable: true,
  configurable: true,
});
Object.defineProperty(URL, 'revokeObjectURL', {
  value: (url?: string): void => {
    if (url) createdObjectUrls.delete(url);
  },
  writable: true,
  configurable: true,
});

if (!Blob.prototype.text) {
  Object.defineProperty(Blob.prototype, 'text', {
    value: function text(this: Blob): Promise<string> {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    },
    writable: true,
    configurable: true,
  });
}
