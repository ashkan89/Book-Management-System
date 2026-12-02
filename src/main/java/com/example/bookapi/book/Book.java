package com.example.bookapi.book;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "books")
class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(nullable = false, length = 255)
    private String author;

    @Column(nullable = false, length = 32)
    private String isbn;

    @Column(name = "published_year", nullable = false)
    private int publishedYear;

    @Column(nullable = false)
    private boolean available;

    protected Book() {
    }

    Book(String title, String author, String isbn, int publishedYear) {
        updateMetadata(title, author, isbn, publishedYear);
        available = true;
    }

    void updateMetadata(String title, String author, String isbn, int publishedYear) {
        this.title = title;
        this.author = author;
        this.isbn = isbn;
        this.publishedYear = publishedYear;
    }

    void borrow() {
        if (!available) {
            throw new BookAvailabilityException("Book " + id + " is already borrowed.");
        }
        available = false;
    }

    void returnBook() {
        if (available) {
            throw new BookAvailabilityException("Book " + id + " is already available.");
        }
        available = true;
    }

    long getId() {
        return id;
    }

    String getTitle() {
        return title;
    }

    String getAuthor() {
        return author;
    }

    String getIsbn() {
        return isbn;
    }

    int getPublishedYear() {
        return publishedYear;
    }

    boolean isAvailable() {
        return available;
    }
}
