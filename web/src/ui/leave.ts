/** Leaves the app for another address. In a file of its own, because tests cannot leave. */
export function leaveTo(address: string): void {
  window.location.assign(address);
}
