package com.example.todo;

import com.example.todo.dto.TodoRequest;
import com.example.todo.entity.Todo;
import com.example.todo.service.TodoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class TodoApplicationTests {

    @Autowired
    private TodoService todoService;

    @Test
    void contextLoads() {
        assertNotNull(todoService);
    }

    @Test
    void testCreateTodo() {
        TodoRequest request = new TodoRequest();
        request.setTitle("Test Todo");
        request.setDescription("Test Description");
        request.setCompleted(false);

        Todo todo = todoService.createTodo(request);

        assertNotNull(todo.getId());
        assertEquals("Test Todo", todo.getTitle());
        assertEquals("Test Description", todo.getDescription());
        assertFalse(todo.isCompleted());
    }

    @Test
    void testGetAllTodos() {
        TodoRequest request = new TodoRequest();
        request.setTitle("Test Todo");
        todoService.createTodo(request);

        List<Todo> todos = todoService.getAllTodos();
        assertFalse(todos.isEmpty());
    }

    @Test
    void testUpdateTodo() {
        TodoRequest createRequest = new TodoRequest();
        createRequest.setTitle("Original Title");
        Todo todo = todoService.createTodo(createRequest);

        TodoRequest updateRequest = new TodoRequest();
        updateRequest.setTitle("Updated Title");
        updateRequest.setCompleted(true);

        Optional<Todo> updated = todoService.updateTodo(todo.getId(), updateRequest);

        assertTrue(updated.isPresent());
        assertEquals("Updated Title", updated.get().getTitle());
        assertTrue(updated.get().isCompleted());
    }

    @Test
    void testDeleteTodo() {
        TodoRequest request = new TodoRequest();
        request.setTitle("To be deleted");
        Todo todo = todoService.createTodo(request);

        boolean deleted = todoService.deleteTodo(todo.getId());
        assertTrue(deleted);

        Optional<Todo> found = todoService.getTodoById(todo.getId());
        assertFalse(found.isPresent());
    }
}
