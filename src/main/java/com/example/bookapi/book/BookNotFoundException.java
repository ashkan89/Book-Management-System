package com.example.bookapi.book;

class BookNotFoundException extends RuntimeException {

    BookNotFoundException(long id) {
        super("Book " + id + " was not found.");
    }
}
