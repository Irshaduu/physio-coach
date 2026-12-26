/** A workout's picture. Without one: a coloured tile with the first letter of its name. */
export function PhotoTile({ name, photo }: { name: string; photo: string | null }) {
  const shape = 'size-16 flex-none rounded-field';
  if (photo) {
    return (
      <img src={photo} alt="" loading="lazy" decoding="async" className={`${shape} object-cover`} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${shape} grid place-items-center overflow-hidden bg-deep-green text-2xl font-extrabold text-green`}
    >
      {firstLetter(name)}
    </span>
  );
}

/** Malayalam letters and emoji can have several parts, which belong together. */
export function firstLetter(name: string): string {
  const [first] = new Intl.Segmenter().segment(name.trim());
  return first?.segment.toUpperCase() ?? '?';
}
