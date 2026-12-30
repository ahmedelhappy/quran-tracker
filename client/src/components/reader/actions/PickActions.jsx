import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useRunActions, useVerseActions } from '../../../hooks/reader/usePickActions';
import DockedActions from './DockedActions';
import LineActions from './LineActions';

function Actions({ layout, actions, style }) {
  const { picking, menu: { actionsRef } } = useReaderContext();
  if (layout === 'docked') return <DockedActions ref={actionsRef} actions={actions} onClose={picking.close} />;
  return <LineActions ref={actionsRef} layout={layout} actions={actions} onClose={picking.close} style={style} />;
}
const OneVerse = (props) => <Actions actions={useVerseActions()} {...props} />;
const RunOfVerses = (props) => <Actions actions={useRunActions()} {...props} />;

// What can be done with the picked verse, or run of verses. `layout`: 'bar' in the reader's bar on a computer,
// 'popover' beside the pointer after a right-click, 'docked' in the bar on a phone.
export default function PickActions(props) {
  const { picked } = useReaderContext();
  return picked.verse ? <OneVerse {...props} /> : <RunOfVerses {...props} />;
}
