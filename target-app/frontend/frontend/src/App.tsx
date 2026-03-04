import { useTodos } from './hooks/useTodos';
import { TodoForm } from './components/TodoForm';
import { TodoItem } from './components/TodoItem';
import { isOverdue, formatRelativeDate } from './utils/dateUtils';

function App() {
  const { todos, loading, error, addTodo, toggleTodo, deleteTodo } = useTodos();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg text-gray-600">Loading...</div>
      </div>
    );
  }

  // Calculate statistics
  const totalTodos = todos.length;
  const completedTodos = todos.filter(t => t.completed).length;
  const overdueTodos = todos.filter(t => t.dueDate && !t.completed && isOverdue(t.dueDate)).length;
  const dueTodayTodos = todos.filter(t => 
    t.dueDate && !t.completed && formatRelativeDate(t.dueDate) === 'Today'
  ).length;

  // Sort todos: overdue first, then by due date, then by completion status
  const sortedTodos = [...todos].sort((a, b) => {
    // If both have due dates
    if (a.dueDate && b.dueDate) {
      const aOverdue = !a.completed && isOverdue(a.dueDate);
      const bOverdue = !b.completed && isOverdue(b.dueDate);
      
      // Overdue items first
      if (aOverdue && !bOverdue) return -1;
      if (!aOverdue && bOverdue) return 1;
      
      // Then by due date
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    
    // Items with due dates before items without
    if (a.dueDate && !b.dueDate) return -1;
    if (!a.dueDate && b.dueDate) return 1;
    
    // Finally by completion status (incomplete first)
    return Number(a.completed) - Number(b.completed);
  });

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-3xl mx-auto px-4">
        <h1 className="text-4xl font-bold text-gray-900 mb-8 text-center">
          Todo App
        </h1>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Statistics */}
        {totalTodos > 0 && (
          <div className="mb-6 grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-3 rounded-lg shadow-sm text-center">
              <div className="text-2xl font-bold text-gray-900">{totalTodos}</div>
              <div className="text-sm text-gray-600">Total</div>
            </div>
            <div className="bg-white p-3 rounded-lg shadow-sm text-center">
              <div className="text-2xl font-bold text-green-600">{completedTodos}</div>
              <div className="text-sm text-gray-600">Completed</div>
            </div>
            {dueTodayTodos > 0 && (
              <div className="bg-white p-3 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-orange-600">{dueTodayTodos}</div>
                <div className="text-sm text-gray-600">Due Today</div>
              </div>
            )}
            {overdueTodos > 0 && (
              <div className="bg-white p-3 rounded-lg shadow-sm text-center">
                <div className="text-2xl font-bold text-red-600">{overdueTodos}</div>
                <div className="text-sm text-gray-600">Overdue</div>
              </div>
            )}
          </div>
        )}

        <div className="mb-8">
          <TodoForm onSubmit={addTodo} />
        </div>

        <div className="space-y-3">
          {sortedTodos.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No todos yet. Add one above to get started!
            </div>
          ) : (
            sortedTodos.map((todo) => (
              <TodoItem
                key={todo.id}
                todo={todo}
                onToggle={toggleTodo}
                onDelete={deleteTodo}
              />
            ))
          )}
        </div>

        <div className="mt-6 text-center text-sm text-gray-500">
          {totalTodos} {totalTodos === 1 ? 'item' : 'items'} total •{' '}
          {completedTodos} completed
          {overdueTodos > 0 && (
            <span className="text-red-600"> • {overdueTodos} overdue</span>
          )}
          {dueTodayTodos > 0 && (
            <span className="text-orange-600"> • {dueTodayTodos} due today</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;