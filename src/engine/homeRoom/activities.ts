/** Closed vocabulary shared by the visit flag and a Life narration. */
export const SHARED = ["coffee", "dinner", "sit", "watch", "dance", "talk"] as const;
export type Shared = (typeof SHARED)[number];
