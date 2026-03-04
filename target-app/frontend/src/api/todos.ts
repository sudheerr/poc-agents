import { Todo, TodoRequest } from '../types/todo';

const API_BASE_URL = 'http://localhost:8080/api';
const AUTH_HEADER = 'Basic ' + btoa('admin:password');

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': AUTH_HEADER,
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response;
}

export const todoApi = {
  async getAll(): Promise<Todo[]> {
    const response = await fetchWithAuth(`${API_BASE_URL}/todos`);
    return response.json();
  },

  async getById(id: number): Promise<Todo> {
    const response = await fetchWithAuth(`${API_BASE_URL}/todos/${id}`);
    return response.json();
  },

  async create(todo: TodoRequest): Promise<Todo> {
    const response = await fetchWithAuth(`${API_BASE_URL}/todos`, {
      method: 'POST',
      body: JSON.stringify(todo),
    });
    return response.json();
  },

  async update(id: number, todo: Partial<TodoRequest>): Promise<Todo> {
    const response = await fetchWithAuth(`${API_BASE_URL}/todos/${id}`, {
      method: 'PUT',
      body: JSON.stringify(todo),
    });
    return response.json();
  },

  async delete(id: number): Promise<void> {
    await fetchWithAuth(`${API_BASE_URL}/todos/${id}`, {
      method: 'DELETE',
    });
  },
};
