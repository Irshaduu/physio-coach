import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import '../screens/test-tools';
import { Choice } from './choice';
import { Confirm } from './confirm';
import { firstLetter } from './first-letter';
import { NumberStepper } from './number-stepper';
import { Picture } from './stage';
import { Switch } from './switch';

afterEach(() => vi.useRealTimers());

function Times({ start = 20 }: { start?: number }) {
  const [value, setValue] = useState(start);
  return (
    <>
      <NumberStepper label="Times" value={value} min={1} max={50} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

it('a number goes up and down by tapping, and stops at its limits', () => {
  render(<Times start={49} />);
  const more = screen.getByRole('button', { name: 'Times: more' });
  fireEvent.click(more);
  fireEvent.click(more);
  expect(screen.getByRole('status').textContent).toBe('50');
  expect(more.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Times: less' }));
  expect(screen.getByRole('status').textContent).toBe('49');
});

it('a number can be typed, is kept without leaving the field, and is never out of range', () => {
  render(<Times />);
  const field = screen.getByLabelText<HTMLInputElement>('Times');
  fireEvent.change(field, { target: { value: '' } });
  expect(screen.getByRole('status').textContent).toBe('20'); // empty while typing changes nothing
  fireEvent.change(field, { target: { value: '7' } });
  expect(screen.getByRole('status').textContent).toBe('7');
  fireEvent.change(field, { target: { value: '700' } });
  expect(screen.getByRole('status').textContent).toBe('50');
  fireEvent.blur(field);
  expect(field.value).toBe('50');
});

it('a choice has a name and shows what is chosen', () => {
  const chosen = vi.fn();
  const options = [
    { value: 1, name: 'One' },
    { value: 2, name: 'Two' },
  ];
  render(<Choice label="Sessions a day" value={1} options={options} onChange={chosen} />);
  expect(screen.getByRole('group', { name: 'Sessions a day' })).toBeDefined();
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'One' }).checked).toBe(true);
  fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
  expect(chosen).toHaveBeenCalledWith(2);
});

it('a switch says whether it is on, and what the next tap does', () => {
  const changed = vi.fn();
  const view = render(<Switch label="Both sides" on={false} onChange={changed} />);
  const both = screen.getByRole<HTMLInputElement>('switch', { name: 'Both sides' });
  expect(both.checked).toBe(false);
  fireEvent.click(both);
  expect(changed).toHaveBeenLastCalledWith(true);
  view.rerender(<Switch label="Both sides" on onChange={changed} />);
  expect(both.checked).toBe(true);
  fireEvent.click(both);
  expect(changed).toHaveBeenLastCalledWith(false);
});

it('a photo fills its place, but a drawing is never cut off', () => {
  const { container } = render(
    <>
      <Picture name="Drawing" photo="/library/bridge.svg" drawn />
      <Picture name="Photo" photo="blob:photo" drawn={false} part="knee" />
      <Picture name="Part of the body" photo={null} drawn={false} part="knee" />
    </>,
  );
  const pictures = [...container.querySelectorAll('img')];
  expect(pictures.map((each) => each.getAttribute('src'))).toEqual([
    '/library/bridge.svg',
    'blob:photo',
    '/library/part-knee.svg',
  ]);
  const cut = pictures.map(({ className }) => className.includes('object-cover'));
  expect(cut).toEqual([false, true, false]);
});

it('a question takes Escape as "no"', () => {
  const [no, yes] = [vi.fn(), vi.fn()];
  render(<Confirm title="Delete everything?" no="Keep it" yes="Delete" onNo={no} onYes={yes} />);
  fireEvent(screen.getByRole('dialog', { name: 'Delete everything?' }), new Event('cancel'));
  expect(no).toHaveBeenCalledOnce();
  expect(yes).not.toHaveBeenCalled();
});

it('a question takes no answer from shaky hands, neither yes nor no', () => {
  vi.useFakeTimers();
  const [no, yes] = [vi.fn(), vi.fn()];
  render(<Confirm title="Stop this session?" no="Continue" yes="Stop" onNo={no} onYes={yes} />);
  const answers = ['Continue', 'Stop'].map((name) => screen.getByRole('button', { name }));
  const tap = () => {
    for (const answer of answers) fireEvent.click(answer, { detail: 2 });
  };
  tap();
  act(() => vi.advanceTimersByTime(900));
  tap();
  expect([no, yes].map(({ mock }) => mock.calls.length)).toEqual([0, 0]);
  act(() => vi.advanceTimersByTime(100));
  tap();
  expect([no, yes].map(({ mock }) => mock.calls.length)).toEqual([1, 1]);
  vi.useRealTimers();
});

it('a tile shows one whole letter, also in Malayalam', () => {
  expect(firstLetter(' wrist')).toBe('W');
  expect(firstLetter('കൈ')).toBe('കൈ');
  expect(firstLetter('')).toBe('?');
});
