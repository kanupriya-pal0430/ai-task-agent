import { STATUSES, type Task } from '@/lib/board';

const LABELS: Record<Task['status'], string> = { todo: 'To do', doing: 'Doing', done: 'Done' };

interface Props {
  tasks: Task[];
  onMove: (id: string, status: Task['status']) => void;
  onReset: () => void;
}

export function Board({ tasks, onMove, onReset }: Props) {
  return (
    <section className="board" aria-label="Task board">
      <div className="columns">
        {STATUSES.map((status) => {
          const items = tasks.filter((t) => t.status === status);
          return (
            <div key={status} className="column">
              <h2>
                {LABELS[status]} <span className="muted">{items.length}</span>
              </h2>
              {items.map((t) => (
                <article key={t.id} className="task">
                  <p>{t.title}</p>
                  <div className="task-foot">
                    <span className={`prio ${t.priority}`}>{t.priority}</span>
                    <span className="muted">{t.id}</span>
                    <select
                      aria-label={`Status of ${t.title}`}
                      value={t.status}
                      onChange={(e) => onMove(t.id, e.target.value as Task['status'])}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{LABELS[s]}</option>
                      ))}
                    </select>
                  </div>
                </article>
              ))}
              {!items.length && <p className="muted">No tasks</p>}
            </div>
          );
        })}
      </div>
      <button className="btn" onClick={onReset}>Reset sample board</button>
    </section>
  );
}
