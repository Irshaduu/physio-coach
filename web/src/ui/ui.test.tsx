import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import '../screens/test-tools';
import { Choice } from './choice';
import { Confirm } from './confirm';
import { firstLetter } from './first-letter';
import { NumberStepper } from './number-stepper';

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

it('a question takes Escape as "no"', () => {
  const [no, yes] = [vi.fn(), vi.fn()];
  render(<Confirm title="Delete everything?" no="Keep it" yes="Delete" onNo={no} onYes={yes} />);
  fireEvent(screen.getByRole('dialog', { name: 'Delete everything?' }), new Event('cancel'));
  expect(no).toHaveBeenCalledOnce();
  expect(yes).not.toHaveBeenCalled();
});

it('a tile shows one whole letter, also in Malayalam', () => {
  expect(firstLetter(' wrist')).toBe('W');
  expect(firstLetter('കൈ')).toBe('കൈ');
  expect(firstLetter('')).toBe('?');
});
