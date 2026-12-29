const CAP = 50;

// The reader's undo history: ONE timeline for the session, with the verse marks (highlights, hard
// flags, notes) and the strokes of ink in the order they were made, so Ctrl+Z always undoes
// whichever came last.
//
//   { type: 'marks', what, ops }           ops: each verse's state before and after
//   { type: 'ink', page, before, after }   the page's strokes before and after
//
// Reveals of the self-test, page turns, picking and bookmarks (which have a Restore of their own)
// are never in it.
export class EditTimeline {
  #undo = [];
  #redo = [];
  #onChange;

  constructor(onChange) { this.#onChange = onChange; }

  // The step an undo or a redo would take now.
  next(dir) { return (dir === 'undo' ? this.#undo : this.#redo).at(-1); }

  // A new change ends every redo.
  push(step) { this.#set([...this.#undo, step].slice(-CAP), []); }

  // `step` was undone (or redone), so it can now go the other way. It need not be the last one any
  // more: a stroke can be drawn while a mark's request is on its way.
  took(dir, step) {
    const [undo, redo] = [this.#undo, this.#redo].map((steps) => steps.filter((s) => s !== step));
    if (dir === 'undo') redo.push(step);
    else undo.push(step);
    this.#set(undo, redo);
  }

  drop(test) {
    const keep = (step) => !test(step);
    this.#set(this.#undo.filter(keep), this.#redo.filter(keep));
  }

  #set(undo, redo) {
    this.#undo = undo;
    this.#redo = redo;
    this.#onChange({ undo: undo.length > 0, redo: redo.length > 0 });
  }
}
