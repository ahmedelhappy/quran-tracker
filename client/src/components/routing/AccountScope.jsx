import { Fragment, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';

// Everything under the router belongs to ONE account. When it changes under a page that is open (another tab
// signed out, and in as someone else), the pages start over instead of going on showing the previous account's
// data, and saving it into the new session (M-08).
//
// Only one account in place of ANOTHER does that:
//   - a fresh token for the same one (a password changed in another tab) is no change;
//   - nor is signing out: the pages react to that by themselves, and starting over would let one that is
//     still on screen (the Library) store its state again right after signing out cleared it;
//   - nor is the FIRST account to appear, when the session check answers: the public Library is open by then,
//     and starting it over threw away the recitation, the open tafsir and the place the reader had scrolled to.
export default function AccountScope({ children }) {
  const { user } = useAuth();
  const id = user?._id;
  const [scope, setScope] = useState({ id, generation: 0 });
  if (id && id !== scope.id) setScope({ id, generation: scope.id ? scope.generation + 1 : scope.generation });
  return <Fragment key={scope.generation}>{children}</Fragment>;
}
