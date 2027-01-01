import { useRef, type KeyboardEvent } from "react";

/** Enter can finish an IME candidate. Only a fresh Enter sends a reply. */
export function useReplyKeys(send: (field: HTMLTextAreaElement) => void) {
  const composing = useRef(false);
  return {
    onCompositionStart: () => {
      composing.current = true;
    },
    onCompositionEnd: () => {
      composing.current = false;
    },
    onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (
        e.defaultPrevented ||
        e.key !== "Enter" ||
        e.shiftKey ||
        composing.current ||
        e.nativeEvent.isComposing ||
        e.nativeEvent.keyCode === 229
      )
        return;
      e.preventDefault();
      if (!e.repeat) send(e.currentTarget);
    },
  };
}
