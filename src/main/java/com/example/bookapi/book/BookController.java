package com.example.bookapi.book;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/books")
class BookController {

    private final BookService service;

    BookController(BookService service) {
        this.service = service;
    }

    @PostMapping
    ResponseEntity<BookResponse> create(@Valid @RequestBody BookRequest request) {
        BookResponse book = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequestUri()
                .pathSegment("{id}").buildAndExpand(book.id()).toUri();
        return ResponseEntity.created(location).body(book);
    }

    @GetMapping
    List<BookResponse> list(
            @RequestParam(required = false) @Pattern(regexp = BookRequest.NO_NULL_CHARACTERS) String title,
            @RequestParam(required = false) @Pattern(regexp = BookRequest.NO_NULL_CHARACTERS) String author) {
        return service.list(title, author);
    }

    @GetMapping("/{id}")
    BookResponse get(@PathVariable String id) {
        return service.get(parseId(id));
    }

    @PutMapping("/{id}")
    BookResponse update(@PathVariable String id, @Valid @RequestBody BookRequest request) {
        return service.update(parseId(id), request);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable String id) {
        service.delete(parseId(id));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/borrow")
    BookResponse borrow(@PathVariable String id) {
        return service.borrow(parseId(id));
    }

    @PostMapping("/{id}/return")
    BookResponse returnBook(@PathVariable String id) {
        return service.returnBook(parseId(id));
    }

    private static long parseId(String value) {
        try {
            if (value.matches("[0-9]+")) {
                long id = Long.parseLong(value);
                if (id > 0) {
                    return id;
                }
            }
        } catch (NumberFormatException ignored) {
            // The digits exceed the supported long range.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Book ID must be a positive decimal integer.");
    }
}
