export const INPUT_CAPACITY = 65536;
export function createInputBuffer() {
  return new SharedArrayBuffer(16 + INPUT_CAPACITY);
}
// Header: write/read positions, EOF flag, wake sequence (prevents a lost EOF wake-up).
export function enqueueInput(buffer: SharedArrayBuffer, text: string): boolean {
  const header = new Int32Array(buffer, 0, 4),
    bytes = new Uint8Array(buffer, 16);
  const data = new TextEncoder().encode(text),
    write = Atomics.load(header, 0),
    read = Atomics.load(header, 1);
  if (data.length > INPUT_CAPACITY - (write - read)) return false;
  for (let i = 0; i < data.length; i++)
    bytes[(write + i) % INPUT_CAPACITY] = data[i];
  Atomics.store(header, 0, write + data.length);
  Atomics.add(header, 3, 1);
  Atomics.notify(header, 3);
  return true;
}
export function endInput(buffer: SharedArrayBuffer) {
  const header = new Int32Array(buffer, 0, 4);
  Atomics.store(header, 2, 1);
  Atomics.add(header, 3, 1);
  Atomics.notify(header, 3);
}
