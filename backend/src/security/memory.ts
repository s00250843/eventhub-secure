// Helpers for keeping secrets in memory for as short a time as possible.
//
// JavaScript strings can't be wiped (they are immutable and the garbage collector decides
// when they go), so secrets are held in Buffers, which we can overwrite with zeros.

// Overwrite a buffer with zeros once we are finished with it.
export const wipe = (...buffers: (Buffer | undefined)[]): void => {
  for (const buffer of buffers) {
    buffer?.fill(0);
  }
};
