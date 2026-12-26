/** For functions whose types are fixed and whose work is still to come. */
export function notBuilt(name: string): never {
  throw new Error(`${name} is not built yet`);
}
