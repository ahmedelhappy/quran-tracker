import { createContext, useContext } from 'react';

// What the reader's parts share: everything useReader() answers. Each part takes from it by name
// what it draws or does.
export const ReaderContext = createContext(null);
export const useReaderContext = () => useContext(ReaderContext);
