import { useMemo, useRef, useState } from 'react';
import { AssistantContext } from '../hooks/useAssistant';

export const AssistantProvider = ({ children }) => {
  const [open, setOpen] = useState(false);
  // The header's button, so closing the panel can hand focus back to it.
  const buttonRef = useRef(null);
  const value = useMemo(() => ({ open, setOpen, buttonRef }), [open]);
  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
};
