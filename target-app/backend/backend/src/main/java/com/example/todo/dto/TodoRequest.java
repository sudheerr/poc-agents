package com.example.todo.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.Data;
import java.time.LocalDate;

@Data
public class TodoRequest {
    private String title;
    private String description;
    private Boolean completed;
    
    @JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate dueDate;
}