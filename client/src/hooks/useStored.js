import { useEffect, useState } from 'react';
import { storage } from '../utils/safeStorage';

// A state that is remembered on this device, under one of safeStorage's keys.
//   read(text)   the value from what was stored, or from null
//   write(value) what to store
export function useStored(key, read, write = String) {
  const [value, setValue] = useState(() => read(storage.get(key)));
  const text = write(value);
  useEffect(() => { storage.set(key, text); }, [key, text]);
  return [value, setValue];
}
