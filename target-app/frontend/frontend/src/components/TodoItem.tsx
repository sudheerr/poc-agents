import { Todo } from '../types/todo';
import { formatRelativeDate, isOverdue } from '../utils/dateUtils';

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
}

export function TodoItem({ todo, onToggle, onDelete }: TodoItemProps) {
  const isDueDateOverdue = todo.dueDate && !todo.completed && isOverdue(todo.dueDate);
  const isDueDateToday = todo.dueDate && formatRelativeDate(todo.dueDate) === 'Today';

  const getDueDateStyle = () => {
    if (!todo.dueDate) return '';
    if (todo.completed) return 'text-gray-500';
    if (isDueDateOverdue) return 'text-red-600 font-medium';
    if (isDueDateToday) return 'text-orange-600 font-medium';
    return 'text-blue-600';
  };

  const getDueDateIcon = () => {
    if (!todo.dueDate) return null;
    if (isDueDateOverdue) return '🔴';
    if (isDueDateToday) return '🟡';
    return '📅';
  };

  return (
    <div className={`flex items-center gap-3 p-4 bg-white border rounded-lg hover:shadow-md transition-shadow ${
      isDueDateOverdue ? 'border-red-200 bg-red-50' : 'border-gray-200'
    }`}>
      <input
        type="checkbox"
        checked={todo.completed}
        onChange={() => onToggle(todo.id)}
        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
        aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
      />
      <div className="flex-1">
        <h3 className={`font-medium ${todo.completed ? 'line-through text-gray-500' : 'text-gray-900'}`}>
          {todo.title}
        </h3>
        {todo.description && (
          <p className={`text-sm mt-1 ${todo.completed ? 'text-gray-400' : 'text-gray-600'}`}>
            {todo.description}
          </p>
        )}
        {todo.dueDate && (
          <div className={`flex items-center gap-1 text-sm mt-2 ${getDueDateStyle()}`}>
            <span className="text-base" aria-hidden="true">
              {getDueDateIcon()}
            </span>
            <span>
              Due {formatRelativeDate(todo.dueDate)}
              {isDueDateOverdue && (
                <span className="ml-1 text-xs font-normal">(Overdue)</span>
              )}
            </span>
          </div>
        )}
      </div>
      <button
        onClick={() => onDelete(todo.id)}
        className="px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded transition-colors"
        aria-label={`Delete "${todo.title}"`}
      >
        Delete
      </button>
    </div>
  );
}