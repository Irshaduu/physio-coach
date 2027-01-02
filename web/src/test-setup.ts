import 'fake-indexeddb/auto';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { db, forgetAnswers } from './db/schema';

configure({ asyncUtilTimeout: 3000 }); // a busy computer is slow, not wrong

// jsdom has no addresses for pictures.
let count = 0;
URL.createObjectURL = () => `blob:picture-${++count}`;
URL.revokeObjectURL = () => {};

Element.prototype.scrollIntoView = () => {}; // jsdom has no layout
Element.prototype.getClientRects = function () {
  return (this.isConnected ? [{}] : []) as unknown as DOMRectList; // so everything counts as seen
};

// Nor does it paint or measure. The coach on the screen stays away, and nobody is told of a size or
// of what comes into sight. The tests that are about it bring their own.
HTMLCanvasElement.prototype.getContext = () => null;
class Nobody {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(window, { ResizeObserver: Nobody, IntersectionObserver: Nobody });

beforeEach(async () => {
  await db.delete();
  await db.open();
  forgetAnswers();
  localStorage.clear();
});

afterEach(cleanup);
