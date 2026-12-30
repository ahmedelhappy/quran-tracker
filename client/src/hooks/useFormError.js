import { useState } from 'react';
import { flushSync } from 'react-dom';

const same = (field) => field;

// What is wrong with a form, one thing at a time: said under the field it is about, which takes the
// focus, so a screen-reader user hears what to fix where they fix it (M-12); or above the button when
// it is about no field ('form', a refusal from the server say), and the focus stays put.
//   idOf(field)     the id of a field's input
//   formErrorId     the id of the message above the button, when every field should point at it
export function useFormError({ idOf = same, formErrorId } = {}) {
  const [error, setError] = useState(null); // { field, message }
  const messageOf = (field) => (error?.field === field ? error.message : null);
  return {
    idOf,
    messageOf,
    clear: () => setError(null),
    // Rendered before the focus moves (flushSync), so the field is already invalid and described by its
    // error when a screen reader lands on it.
    fail: (field, message) => {
      flushSync(() => setError({ field, message }));
      if (field !== 'form') document.getElementById(idOf(field))?.focus();
    },
    // What ties an input to its message, or to the help under it (`helpId`) while there is none.
    inputProps: (field, helpId) => {
      if (messageOf(field)) return { 'aria-invalid': true, 'aria-describedby': `${idOf(field)}-error` };
      if (formErrorId && messageOf('form')) return { 'aria-invalid': true, 'aria-describedby': formErrorId };
      return helpId ? { 'aria-describedby': helpId } : {};
    },
  };
}
