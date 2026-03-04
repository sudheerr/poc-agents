export interface Todo {
  id: number;
  title: string;
  description: string;
  completed: boolean;
}

export interface TodoRequest {
  title: string;
  description?: string;
  completed?: boolean;
}
