package com.example.bookapi.book;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

record BookRequest(
        @NotBlank @Size(max = 255) @Pattern(regexp = NO_NULL_CHARACTERS, message = NULL_CHARACTER_MESSAGE) String title,
        @NotBlank @Size(max = 255) @Pattern(regexp = NO_NULL_CHARACTERS, message = NULL_CHARACTER_MESSAGE) String author,
        @NotBlank @Size(max = 32) @Pattern(regexp = NO_NULL_CHARACTERS, message = NULL_CHARACTER_MESSAGE) String isbn,
        @NotNull @Positive Integer publishedYear) {

    static final String NO_NULL_CHARACTERS = "[^\\x00]*";
    private static final String NULL_CHARACTER_MESSAGE = "must not contain a null character";

    BookRequest {
        title = strip(title);
        author = strip(author);
        isbn = strip(isbn);
    }

    private static String strip(String value) {
        return value == null ? null : value.strip();
    }
}
