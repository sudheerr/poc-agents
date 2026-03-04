package com.example.todo.dto;

import com.example.todo.entity.Todo;
import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;
import java.time.LocalDate;

@Data
public class TodoResponse {
    private Long id;
    private String title;
    private String description;
    private boolean completed;
    
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate dueDate;

    public static TodoResponse fromEntity(Todo todo) {
        TodoResponse response = new TodoResponse();
        response.setId(todo.getId());
        response.setTitle(todo.getTitle());
        response.setDescription(todo.getDescription());
        response.setCompleted(todo.isCompleted());
        response.setDueDate(todo.getDueDate());
        return response;
    }
}