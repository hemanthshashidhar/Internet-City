// Apply only complete snapshots or successive revisions from the same stream.
export function applyFrame(index, previous, frame) {
  if (
    frame.version !== 1 ||
    !Number.isSafeInteger(frame.seq) ||
    !Array.isArray(frame.gone) ||
    !Array.isArray(frame.up)
  )
    throw Error("Unsupported revision");
  if (!frame.snapshot) {
    if (frame.seq <= previous) return null;
    if (frame.seq !== previous + 1) throw Error("Revision gap");
  } else index.clear();
  for (const key of frame.gone) index.delete(key);
  for (const row of frame.up) index.set(row.id, row);
  const { up, gone, ...sample } = frame;
  return { ...sample, rows: [...index.values()] };
}
