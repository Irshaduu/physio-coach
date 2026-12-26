/** For the tests of the screens. */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { Screens } from '../app';

// jsdom knows <dialog>, but not how to open it.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>;
}

/** Opens the app at an address. */
export function open(address = '/') {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <Screens />
      <Address />
    </MemoryRouter>,
  );
}

export const address = () => screen.getByTestId('address').textContent;

/** Taps a button or a link, once it is there. */
export async function tap(name: string | RegExp, role: 'button' | 'link' | 'radio' = 'button') {
  fireEvent.click(await screen.findByRole(role, { name }));
}

/** Types into a field, once it is there. */
export async function type(label: string | RegExp, value: string) {
  fireEvent.change(await screen.findByLabelText(label), { target: { value } });
}
