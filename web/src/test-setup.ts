import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { db } from './db/schema';

// jsdom has no addresses for pictures.
let count = 0;
URL.createObjectURL = () => `blob:picture-${++count}`;
URL.revokeObjectURL = () => {};

Element.prototype.scrollIntoView = () => {}; // jsdom has no layout

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(cleanup);
