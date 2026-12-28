/** A few words every page says the same way. */
export const eb = (amount: number): string => `${amount.toLocaleString("en-US")}eb`;
export const minus = (amount: number): string => (amount ? `−${amount}` : "no");
