import { useEffect, useEffectEvent } from 'react';
import { listen } from '../utils/listen';

// How the app's small menus are put away: with a press anywhere else, and with Escape. Both only while
// `isOn`.

// A press outside all of `refs`. By a listener rather than a backdrop, which would eat that press and make
// every first click on the page a wasted one. In the capture phase, so that nothing under the pointer can
// keep it from being heard.
export function usePressOutside(refs, onPress, isOn = true) {
  const press = useEffectEvent((e) => {
    if (!refs.some((ref) => ref.current?.contains(e.target))) onPress(e);
  });
  useEffect(() => {
    if (!isOn) return undefined;
    return listen(document, { pointerdown: (e) => press(e) }, true);
  }, [isOn]);
}

// The press is spent here, before anything on the page can see it: one Escape closes the innermost thing
// only, not the panel or the selection underneath as well.
export function useEscape(onEscape, isOn = true) {
  const press = useEffectEvent((e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    onEscape();
  });
  useEffect(() => {
    if (!isOn) return undefined;
    return listen(window, { keydown: (e) => press(e) }, true);
  }, [isOn]);
}
