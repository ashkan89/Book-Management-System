package com.example.bookapi.book;

import java.net.URI;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class BookApiIntegrationTest {

    private static final String BOOKS = "/api/books";
    private static final String MISSING_BOOK = BOOKS + "/" + Long.MAX_VALUE;
    private static final String VALID_METADATA = """
            {"title":"  Clean Code  ","author":" Robert Martin ","isbn":" 00-12345 ","publishedYear":2008}
            """;

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:19.0");

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void clearBooks() {
        jdbc.update("DELETE FROM books");
    }

    @Test
    void createsAndRetrievesNormalizedMetadata() throws Exception {
        MvcResult created = mvc.perform(post(BOOKS).contentType(MediaType.APPLICATION_JSON).content(VALID_METADATA))
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(header().exists(HttpHeaders.LOCATION))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.available").value(true))
                .andReturn();

        String path = locationPath(created);
        long id = Long.parseLong(path.substring((BOOKS + "/").length()));
        assertThat(id).isPositive();
        mvc.perform(get(path))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(is(id), Long.class))
                .andExpect(jsonPath("$.title").value("Clean Code"))
                .andExpect(jsonPath("$.author").value("Robert Martin"))
                .andExpect(jsonPath("$.isbn").value("00-12345"))
                .andExpect(jsonPath("$.publishedYear").value(2008))
                .andExpect(jsonPath("$.available").value(true))
                .andExpect(content().json(created.getResponse().getContentAsString()));
    }

    @Test
    void returnsProblemDetailsForMissingBook() throws Exception {
        mvc.perform(get(MISSING_BOOK))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Book " + Long.MAX_VALUE + " was not found."));
    }

    @Test
    void rejectsSecondBorrowAndKeepsBookBorrowed() throws Exception {
        String path = createBook(VALID_METADATA);
        mvc.perform(post(path + "/borrow"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.available").value(false));
        mvc.perform(post(path + "/borrow"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(endsWith("is already borrowed.")));
        mvc.perform(get(path)).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(false));
    }

    @Test
    void returnsBorrowedBookAndRejectsReturningAnAvailableBook() throws Exception {
        String path = createBook(VALID_METADATA);
        mvc.perform(post(path + "/borrow")).andExpect(status().isOk());
        mvc.perform(post(path + "/return"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));
        mvc.perform(post(path + "/return"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(endsWith("is already available.")));
        mvc.perform(get(path)).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));
    }

    @ParameterizedTest
    @ValueSource(strings = {"borrow", "return"})
    void lifecycleOperationOnMissingBookReturnsNotFound(String operation) throws Exception {
        mvc.perform(post(MISSING_BOOK + "/" + operation))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void replacesMetadataAndDeletesBorrowedBook() throws Exception {
        String path = createBook(VALID_METADATA);
        mvc.perform(post(path + "/borrow")).andExpect(status().isOk());
        MvcResult updated = mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content("""
                {"title":" Clean Architecture ","author":" Robert C. Martin ","isbn":" 00-98765 ","publishedYear":2017}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Clean Architecture"))
                .andExpect(jsonPath("$.author").value("Robert C. Martin"))
                .andExpect(jsonPath("$.isbn").value("00-98765"))
                .andExpect(jsonPath("$.publishedYear").value(2017))
                .andExpect(jsonPath("$.available").value(false))
                .andReturn();
        mvc.perform(get(path)).andExpect(status().isOk()).andExpect(content().json(updated.getResponse().getContentAsString()));
        mvc.perform(delete(path)).andExpect(status().isNoContent()).andExpect(content().string(""));
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(delete(path)).andExpect(status().isNotFound());
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(VALID_METADATA))
                .andExpect(status().isNotFound());
    }

    @Test
    void searchesCaseInsensitiveLiteralSubstringsWithOptionalAndFilters() throws Exception {
        createBook("""
                {"title":"Clean 100%_ Java","author":"Ada Back\\\\slash","isbn":"A","publishedYear":2026}
                """);
        createBook("""
                {"title":"Clean 100XY Java","author":"Grace Ada","isbn":"A","publishedYear":2026}
                """);
        createBook("""
                {"title":"Database Design","author":"Grace Hopper","isbn":"B","publishedYear":2026}
                """);

        mvc.perform(get(BOOKS).param("title", "  cLeAn  "))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].title").value("Clean 100%_ Java"))
                .andExpect(jsonPath("$[1].title").value("Clean 100XY Java"));
        mvc.perform(get(BOOKS).param("author", "graCE"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].author").value("Grace Ada"))
                .andExpect(jsonPath("$[1].author").value("Grace Hopper"));
        mvc.perform(get(BOOKS).param("title", "clean").param("author", "grace"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].author").value("Grace Ada"));
        mvc.perform(get(BOOKS).param("title", "database").param("author", "back"))
                .andExpect(status().isOk()).andExpect(content().json("[]"));
        mvc.perform(get(BOOKS).param("title", " \t ").param("author", ""))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
        mvc.perform(get(BOOKS).param("title", "%_"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].title").value("Clean 100%_ Java"));
        mvc.perform(get(BOOKS).param("author", "back\\slash"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].author").value("Ada Back\\slash"));
    }

    @Test
    void reportsInvalidFields() throws Exception {
        mvc.perform(post(BOOKS).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"   \",\"isbn\":\"000\",\"publishedYear\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("title", "author", "publishedYear")));
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"title\":\"A\",\"author\":\"B\",\"isbn\":\"01\",\"publishedYear\":2026.5}",
            "{\"title\":\"A\",\"author\":\"B\",\"isbn\":\"01\",\"publishedYear\":\"2026\"}",
            "{\"title\":\"A\",\"author\":\"B\",\"isbn\":1,\"publishedYear\":2026}",
            "{\"title\":\"A\",\"author\":\"B\",\"isbn\":\"01\",\"publishedYear\":2026,\"available\":false}",
            "{\"title\":\"A\",\"author\":\"B\",\"isbn\":\"01\",\"publishedYear\":2026,\"id\":null}",
            "{\"title\":"
    })
    void rejectsInvalidJsonOrServerManagedFields(String payload) throws Exception {
        mvc.perform(post(BOOKS).contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @ParameterizedTest
    @ValueSource(strings = {"abc", "0", "-1", "0x10", "9223372036854775808"})
    void rejectsInvalidId(String id) throws Exception {
        mvc.perform(get(BOOKS + "/{id}", id))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value("Book ID must be a positive decimal integer."));
    }

    @Test
    void simultaneousBorrowsYieldOneSuccessAndOneConflict() throws Exception {
        String path = createBook(VALID_METADATA);
        ExecutorService workers = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<Integer> borrow = () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Borrow requests were not released in time");
            }
            return mvc.perform(post(path + "/borrow")).andReturn().getResponse().getStatus();
        };

        try {
            Future<Integer> first = workers.submit(borrow);
            Future<Integer> second = workers.submit(borrow);
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(new int[]{first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS)})
                    .containsExactlyInAnyOrder(200, 409);
        } finally {
            start.countDown();
            workers.shutdownNow();
        }
        mvc.perform(get(path)).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(false));
    }

    private String createBook(String metadata) throws Exception {
        return locationPath(mvc.perform(post(BOOKS).contentType(MediaType.APPLICATION_JSON).content(metadata))
                .andExpect(status().isCreated()).andReturn());
    }

    private static String locationPath(MvcResult result) {
        return URI.create(result.getResponse().getHeader(HttpHeaders.LOCATION)).getPath();
    }
}
