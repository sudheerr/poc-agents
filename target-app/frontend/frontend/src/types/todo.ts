export interface Todo {
  id: number;
  title: string;
  description: string;
  completed: boolean;
  dueDate?: string; // ISO date string (YYYY-MM-DD)
}

export interface TodoRequest {
  title: string;
  description?: string;
  completed?: boolean;
  dueDate?: string; // ISO date string (YYYY-MM-DD)
}