package com.example.bookapi.book;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class BookService {

    private final BookRepository repository;

    BookService(BookRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public BookResponse create(BookRequest request) {
        Book book = new Book(request.title(), request.author(), request.isbn(), request.publishedYear());
        return BookResponse.from(repository.save(book));
    }

    @Transactional(readOnly = true)
    public List<BookResponse> list(String title, String author) {
        return repository.findByTitleContainingIgnoreCaseAndAuthorContainingIgnoreCaseOrderByIdAsc(
                        searchTerm(title), searchTerm(author))
                .stream().map(BookResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public BookResponse get(long id) {
        return repository.findById(id).map(BookResponse::from)
                .orElseThrow(() -> new BookNotFoundException(id));
    }

    @Transactional
    public BookResponse update(long id, BookRequest request) {
        Book book = bookForUpdate(id);
        book.updateMetadata(request.title(), request.author(), request.isbn(), request.publishedYear());
        return BookResponse.from(book);
    }

    @Transactional
    public void delete(long id) {
        repository.delete(bookForUpdate(id));
    }

    @Transactional
    public BookResponse borrow(long id) {
        Book book = bookForUpdate(id);
        book.borrow();
        return BookResponse.from(book);
    }

    @Transactional
    public BookResponse returnBook(long id) {
        Book book = bookForUpdate(id);
        book.returnBook();
        return BookResponse.from(book);
    }

    private Book bookForUpdate(long id) {
        return repository.findByIdForUpdate(id).orElseThrow(() -> new BookNotFoundException(id));
    }

    private static String searchTerm(String value) {
        return value == null ? "" : value.strip();
    }
}
