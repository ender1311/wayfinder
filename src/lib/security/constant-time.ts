import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compares two secrets without leaking their relationship through timing.
 *
 * `crypto.timingSafeEqual` requires equal-length buffers and throws otherwise —
 * which would itself leak length and reintroduce an early-exit branch. Hashing
 * both inputs to a fixed 32-byte digest first sidesteps that: the comparison is
 * always over equal-length buffers, length differences fall out as digest
 * differences, and no branch depends on where the inputs diverge.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a, "utf8").digest();
  const digestB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}
