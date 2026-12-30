import { useEffect, useRef } from 'react';

// A text edited where it stands: Enter saves, Escape cancels, leaving the field saves. It opens with
// the focus and, unless `selectsAll` is off, all of the text selected.
//   onDone(text | null, byKeyboard)   once; null: cancelled. Finished from the keyboard, the focus has
//                                     nowhere to go and is the caller's to place.
//   ref                               the field, for a button beside it that saves by blurring it
export default function InlineEdit({ text = '', selectsAll = true, onDone, ref: givenRef, ...rest }) {
  const ownRef = useRef(null);
  const ref = givenRef ?? ownRef;
  const isFinished = useRef(false);
  const finish = (result, byKeyboard) => {
    if (isFinished.current) return; // Enter also takes the field away, which blurs it
    isFinished.current = true;
    onDone(result, byKeyboard);
  };
  useEffect(() => {
    ref.current?.focus();
    if (selectsAll) ref.current?.select();
  }, [ref, selectsAll]);
  return (
    <input
      ref={ref}
      defaultValue={text}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        if (e.key === 'Escape') e.stopPropagation();
        finish(e.key === 'Enter' ? e.currentTarget.value : null, true);
      }}
      onBlur={(e) => finish(e.currentTarget.value, false)}
      {...rest}
    />
  );
}
