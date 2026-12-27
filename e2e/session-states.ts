import { expect } from '@playwright/test';
import { coach, exercise, phase, phone, run, type State, type Tools } from './phone';

const ONCE = { reps: 1 }; // of each side, so that the second one comes soon

/** Every state of the session and of its end. */
export const SESSION_STATES: State[] = [
  {
    name: 'session safety',
    main: ['settings', 'stop', 'pause', 'skip'],
    open: (at) => coach(at, phase(at.page, at.text.about_safety)),
  },
  {
    name: 'session explains',
    main: ['settings', 'stop', 'pause', 'skip'],
    open: (at) => coach(at, phase(at.page, at.text.how_example)),
  },
  {
    name: 'session explains, ready-made',
    main: ['settings', 'stop', 'pause'],
    open: async (at) => {
      const { description, description_ml } = exercise('assisted-knee-extension');
      const words = at.language === 'ml' ? description_ml : description;
      await coach(at, phase(at.page, words), { ready: ['assisted-knee-extension'] });
    },
  },
  {
    name: 'session hold',
    main: ['settings', 'stop', 'pause', 'skip'],
    open: (at) => coach(at, phase(at.page, at.text.hold, 7)),
  },
  {
    name: 'session first side',
    main: ['settings', 'stop', 'pause'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7), { ready: ['quad-set'] });
      await expect(at.page.getByText(at.text.side_of(1))).toBeVisible();
    },
  },
  {
    name: 'session other side',
    main: ['settings', 'stop', 'pause'],
    open: (at) =>
      coach(at, phase(at.page, at.text.other_side, 3), { ready: ['quad-set'], numbers: ONCE }),
  },
  {
    name: 'session second side',
    main: ['settings', 'stop', 'pause'],
    open: async (at) => {
      const second = at.page.getByText(at.text.side_of(2));
      await coach(at, async () => (await second.count()) > 0, {
        ready: ['quad-set'],
        numbers: ONCE,
      });
      await run(at.page, phase(at.page, at.text.hold, 7));
    },
  },
  {
    name: 'session moving',
    main: ['settings', 'stop', 'pause'],
    open: (at) => coach(at, phase(at.page, at.text.keep_moving, 7), { ready: ['ankle-circles'] }),
  },
  {
    name: 'session slowly',
    main: ['settings', 'stop', 'pause'],
    open: (at) => coach(at, phase(at.page, at.text.slowly, 7), { ready: ['heel-drop'] }),
  },
  {
    name: 'session relax',
    main: ['settings', 'stop', 'pause', 'skip'],
    open: (at) => coach(at, phase(at.page, at.text.relax, 4)),
  },
  {
    name: 'session rest',
    main: ['settings', 'stop', 'pause', 'skip'],
    open: (at) =>
      coach(at, phase(at.page, at.text.rest, 28), {
        ready: ['quad-set', 'heel-drop'],
        numbers: { ...ONCE, both_sides: false },
      }),
  },
  {
    name: 'session paused',
    main: ['settings', 'stop', 'continue', 'skip'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.getByRole('button', { name: at.text.pause }).click();
    },
  },
  {
    name: 'session away',
    main: ['settings', 'stop', 'continue', 'skip'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.clock.fastForward(120_000);
      await run(at.page, phase(at.page, at.text.paused_away));
    },
  },
  {
    name: 'session after skip',
    main: ['go_back', 'settings', 'stop', 'pause', 'skip'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7), { mine: 2, ready: 1 });
      await at.page.getByRole('button', { name: at.text.skip }).click();
      await expect(at.page.getByRole('button', { name: at.text.go_back })).toBeVisible();
    },
  },
  {
    name: 'session settings',
    main: ['continue'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.getByRole('button', { name: at.text.settings }).click();
      await expect(at.page.getByRole('dialog', { name: at.text.settings })).toBeVisible();
    },
  },
  {
    name: 'session stop, nothing done',
    main: ['continue', 'stop'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.hold, 7));
      await at.page.getByRole('button', { name: at.text.stop, exact: true }).click();
    },
  },
  {
    name: 'session stop, something done',
    main: ['continue', 'end_and_save'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.relax, 4));
      await at.page.getByRole('button', { name: at.text.stop, exact: true }).click();
    },
  },
  {
    name: 'session after a reload',
    main: ['continue'],
    open: async (at) => {
      await coach(at, phase(at.page, at.text.relax, 4));
      await at.page.reload();
      await run(at.page, phase(at.page, at.text.to_plan));
    },
  },
  {
    name: 'session, none is running',
    main: ['to_plan'],
    open: async (at) => {
      await phone(at, '/go');
      await run(at.page, phase(at.page, at.text.no_run));
    },
  },
  ...[
    [20, 20],
    [0, 20],
  ].map(([done, target]) => ({
    name: `finished ${done}`,
    main: ['done'] as State['main'],
    open: async (at: Tools) => {
      await phone(at, '/done', { mine: 1, days: [0, 1, 2] });
      await at.page.evaluate((usr) => history.replaceState({ usr, key: 'finish', idx: 0 }, ''), {
        done,
        target,
      });
      await at.page.reload();
      await expect(at.page.getByRole('heading', { level: 1 })).toBeVisible();
    },
  })),
];
