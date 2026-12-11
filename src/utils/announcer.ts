// Speaks a message once it has stopped changing for a while, so a screen reader
// hears where a slider or stepper settled, not every step on the way. The
// first message only sets the baseline (nothing is announced on page load),
// and a change that returns to what was last said is not announced either.
export function createAnnouncer(
  speak: (message: string) => void,
  delayMs = 1000,
) {
  let said: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  return {
    set(message: string) {
      clearTimeout(timer);
      if (said === undefined || message === said) {
        said = message;
        return;
      }
      timer = setTimeout(() => {
        said = message;
        speak(message);
      }, delayMs);
    },
    cancel() {
      clearTimeout(timer);
    },
  };
}
