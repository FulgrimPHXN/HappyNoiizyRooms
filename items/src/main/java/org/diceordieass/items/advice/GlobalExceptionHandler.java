package org.diceordieass.items.advice;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.dao.*;
import org.springframework.security.access.AccessDeniedException;
@RestControllerAdvice
public class GlobalExceptionHandler {
    @ExceptionHandler(NoSuchElementException.class)
    ProblemDetail missing(NoSuchElementException e) { return problem(HttpStatus.NOT_FOUND, e.getMessage()); }
    @ExceptionHandler(AccessDeniedException.class)
    ProblemDetail denied(AccessDeniedException e) { return problem(HttpStatus.FORBIDDEN, e.getMessage()); }
    @ExceptionHandler({IllegalArgumentException.class, MethodArgumentTypeMismatchException.class, HttpMessageNotReadableException.class})
    ProblemDetail invalid(Exception e) { return problem(HttpStatus.BAD_REQUEST, "Некорректный запрос"); }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail validation(MethodArgumentNotValidException e) {
        var result = problem(HttpStatus.BAD_REQUEST, "Ошибка валидации");
        result.setProperty("errors", e.getBindingResult().getFieldErrors().stream().collect(Collectors.toMap(
            error -> error.getField(), error -> Objects.requireNonNullElse(error.getDefaultMessage(), "Некорректное значение"), (a,b) -> a)));
        return result;
    }
    @ExceptionHandler({DataIntegrityViolationException.class, OptimisticLockingFailureException.class})
    ProblemDetail conflict(Exception e) { return problem(HttpStatus.CONFLICT, "Конфликт изменения данных"); }
    private ProblemDetail problem(HttpStatus status, String detail) { return ProblemDetail.forStatusAndDetail(status, detail); }
}
