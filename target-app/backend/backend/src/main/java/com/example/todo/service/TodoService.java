package com.example.todo.service;

import com.example.todo.dto.TodoRequest;
import com.example.todo.entity.Todo;
import com.example.todo.repository.TodoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class TodoService {
    private final TodoRepository todoRepository;

    public List<Todo> getAllTodos() {
        return todoRepository.findAll();
    }

    public Optional<Todo> getTodoById(Long id) {
        return todoRepository.findById(id);
    }

    public Todo createTodo(TodoRequest request) {
        Todo todo = new Todo();
        todo.setTitle(request.getTitle());
        todo.setDescription(request.getDescription());
        todo.setCompleted(request.getCompleted() != null ? request.getCompleted() : false);
        todo.setDueDate(request.getDueDate());
        return todoRepository.save(todo);
    }

    public Optional<Todo> updateTodo(Long id, TodoRequest request) {
        return todoRepository.findById(id).map(todo -> {
            if (request.getTitle() != null) {
                todo.setTitle(request.getTitle());
            }
            if (request.getDescription() != null) {
                todo.setDescription(request.getDescription());
            }
            if (request.getCompleted() != null) {
                todo.setCompleted(request.getCompleted());
            }
            if (request.getDueDate() != null) {
                todo.setDueDate(request.getDueDate());
            }
            return todoRepository.save(todo);
        });
    }

    public boolean deleteTodo(Long id) {
        if (todoRepository.existsById(id)) {
            todoRepository.deleteById(id);
            return true;
        }
        return false;
    }
}