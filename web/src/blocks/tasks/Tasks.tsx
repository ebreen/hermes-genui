// tasks: work-order / action-item cards. A status box, a title, and a meta line (owner · due · priority).
// A task with details (`info`) has an ⓘ at the end of its row, level with its title, and its details open right under
// it. A task with `run` keeps sending: only the ⓘ opens details (it sits beside the button, never inside it). A task
// without `run` opens them on a tap anywhere (the ⓘ is the keyboard way in).
import { useContext } from "react";
import { useInfo } from "../../core/info/useInfo";
import { BlockActions } from "../../host/actions";
import type { TaskItem, TaskStatus, TasksBlock } from "./read";

const GLYPH: Record<TaskStatus, string> = { todo: "○", doing: "◐", blocked: "✕", done: "●" };
const STATUS_TONE: Record<TaskStatus, string> = { todo: "neutral", doing: "good", blocked: "bad", done: "good" };
const PRIORITY_TONE: Record<string, string> = { low: "neutral", med: "warn", high: "bad" };

export function Tasks({ items, title }: TasksBlock) {
  const { send } = useContext(BlockActions);
  return (
    <figure className="hb-tasks">
      {title && <figcaption className="hb-chart-title">{title}</figcaption>}
      <ul className="hb-task-list">
        {items.map((task, i) => <Task key={i} task={task} id={`items.${i}`} onRun={task.run ? () => send(task.run!) : undefined} />)}
      </ul>
    </figure>
  );
}

// `id` is the task's index path, e.g. "items.2" (useInfo puts the block's slot in front).
function Task({ task, id, onRun }: { task: TaskItem; id: string; onRun?: () => void }) {
  const details = useInfo({
    info: task.info, title: task.infoTitle ?? task.title, meta: [task.owner, task.due].filter(Boolean).join(" · ") || undefined, id,
  });
  const status = task.status ?? "todo";
  const body = (
    <>
      <span className={`hb-task-box hb-tone-${STATUS_TONE[status]}`} aria-hidden="true">{GLYPH[status]}</span>
      <span className="hb-task-text">
        <span className={`hb-task-title${status === "done" ? " hb-task-done" : ""}`}>{task.title}</span>
        {(task.owner || task.due || task.priority) && (
          <span className="hb-task-meta">
            {task.owner && <span className="hb-task-owner">{task.owner}</span>}
            {task.due && <span className="hb-task-due">{task.due}</span>}
            {task.priority && <span className={`hb-task-prio hb-tone-${PRIORITY_TONE[task.priority]}`}>{task.priority}</span>}
          </span>
        )}
        {task.note && <span className="hb-task-note">{task.note}</span>}
      </span>
    </>
  );
  const label = `${task.title}, ${status}${task.owner ? `, ${task.owner}` : ""}`;
  const hit = onRun
    ? <button type="button" className="hb-task-hit" onClick={onRun}>{body}</button>
    : details.has
      ? <div className="hb-task-hit hb-task-static hb-task-open" onClick={details.open}>{body}</div>
      : <div className="hb-task-hit hb-task-static">{body}</div>;
  // The ⓘ is a button of its own, so it sits beside the task's tappable part; the peek goes last, outside it, on a line
  // of its own (a tap inside the details is never a tap on the task).
  return (
    <li className={details.has ? "hb-task hb-task-has" : "hb-task"} aria-label={label}>
      {hit}{details.mark}{details.peek}
    </li>
  );
}
