'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { runTool, SAMPLE_TASKS, type Task, type ToolName } from './board';

const KEY = 'ai-task-agent:board:v2';

export interface Checkpoint {
  label: string;
  tasks: Task[];
}
interface Saved {
  tasks: Task[];
  checkpoints: Checkpoint[];
}

/**
 * The board never changes an array in place, so an old array is a free snapshot.
 * We keep one per agent request. Undo puts the whole board back to that moment.
 */
export function useBoard() {
  const [state, setState] = useState<Saved>({ tasks: SAMPLE_TASKS, checkpoints: [] });
  // Tools can run several times before React renders again, so they read the newest board from a ref
  const ref = useRef(state);

  const save = useCallback((next: Saved) => {
    ref.current = next;
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // private mode or full storage: the board still works until reload
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) save(JSON.parse(saved));
    } catch {
      // broken data: keep the sample tasks
    }
  }, [save]);

  const run = useCallback(
    (name: ToolName, input: unknown) => {
      const { tasks, result } = runTool(ref.current.tasks, name, input);
      if (tasks !== ref.current.tasks) save({ ...ref.current, tasks });
      return result;
    },
    [save],
  );

  const { tasks, checkpoints } = state;
  const last = checkpoints.at(-1);
  return {
    tasks,
    run,
    checkpoint: (label: string) =>
      save({ tasks: ref.current.tasks, checkpoints: [...ref.current.checkpoints, { label, tasks: ref.current.tasks }].slice(-20) }),
    /** The last request that really changed something. */
    undoable: last && last.tasks !== tasks && JSON.stringify(last.tasks) !== JSON.stringify(tasks) ? last : null,
    undo: () => last && save({ tasks: last.tasks, checkpoints: checkpoints.slice(0, -1) }),
    reset: () => save({ tasks: SAMPLE_TASKS, checkpoints: [] }),
  };
}
