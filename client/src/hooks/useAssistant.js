import { createContext, useContext } from 'react';

// Whether the chat assistant is open, and the button that opens it. The button
// lives in the page's header (Navbar) and the panel outside every page
// (components/assistant), so they meet here. Context and hook only: the provider is
// in context/AssistantContext.jsx, for Fast Refresh.
export const AssistantContext = createContext({ open: false, setOpen: () => {}, buttonRef: { current: null } });

export const useAssistant = () => useContext(AssistantContext);
