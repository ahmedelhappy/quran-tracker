import { useTranslation } from 'react-i18next';
import { FiChevronRight } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { taskDetail } from '../../utils/taskLabels';
import Button from '../ui/Button';
import TaskCheck from './TaskCheck';

const linkTo = ({ pageNumber }) => `/library?page=${pageNumber}`;
const inkOf = (done) => (done ? 'text-muted' : 'text-ink');

// A page to review: the row itself opens it.
function ReviewPage({ task, title, detail, done }) {
  const { t } = useTranslation();
  return (
    <Link to={linkTo(task)} className="group min-w-0 grow flex items-center gap-2 min-h-11 ps-1.5 pe-2 rounded-xl hover:bg-subtle transition-colors">
      <span className="min-w-0 grow flex flex-wrap items-baseline gap-x-2">
        <span className={`text-ui font-medium ${inkOf(done)}`}>{title}</span>
        {detail && <span className="text-sm text-muted">{detail}</span>}
      </span>
      {done
        ? <span className="shrink-0 text-caption text-muted">{t('dashboard.done')}</span>
        : <FiChevronRight className="w-4 h-4 shrink-0 text-muted rtl:rotate-180" aria-hidden="true" />}
    </Link>
  );
}

// A page to memorize. "Memorize" opens it in the reader: that is the work, the check only records it. "Already know
// it" counts a page without spending today's goal on it.
function NewPage({ task, title, detail, done, busy, isExtra, onAlreadyKnow }) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 grow flex flex-wrap items-center gap-x-3 gap-y-1 ps-1.5 pe-1 py-0.5">
      <div className="min-w-0 grow basis-40">
        <p className={`text-base font-medium ${inkOf(done)}`}>{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      {done ? (
        <span className="shrink-0 pe-1 text-caption text-muted">{t('dashboard.done')}</span>
      ) : (
        <div className="flex items-center max-sm:flex-row-reverse gap-1">
          {onAlreadyKnow && (
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => onAlreadyKnow(task)}>
              {t('dashboard.alreadyKnow')}
            </Button>
          )}
          <Button size="sm" variant={isExtra ? 'secondary' : 'primary'} to={linkTo(task)}>
            {t('dashboard.memorize')}
          </Button>
        </div>
      )}
    </div>
  );
}

// One page of today's plan: a check, what it is, and the way to it. A task is the page with a `type`, 'new' or
// 'review'. `isExtra` is a page past today's plan: an offer, so its button is a quieter one. `done`, `busy` and
// `canUndo` are as utils/taskLedger.js has them.
export default function TaskRow({
  task, isExtra = false, done = false, busy = false, canUndo = true, onComplete, onUndo, onAlreadyKnow,
}) {
  const { t, i18n } = useTranslation();
  const isNew = task.type === 'new';
  const title = t('dashboard.fmtPage', { num: task.pageNumber });
  const shown = { task, title, detail: taskDetail(task, i18n.language === 'ar', t), done };
  return (
    <li
      data-testid="task-row"
      data-page={task.pageNumber}
      data-done={done || undefined}
      className={`flex ${isNew ? 'items-start py-1.5' : 'items-center'}`}
    >
      <TaskCheck title={title} done={done} busy={busy} canUndo={canUndo} onClick={() => (done ? onUndo : onComplete)?.(task)} />
      {isNew
        ? <NewPage {...shown} busy={busy} isExtra={isExtra} onAlreadyKnow={onAlreadyKnow} />
        : <ReviewPage {...shown} />}
    </li>
  );
}
