// Whether an element shows its focus, which is the keyboard's, and not the one that a tap or a click leaves
// behind.
export const isFocusVisible = (element) => {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
};
