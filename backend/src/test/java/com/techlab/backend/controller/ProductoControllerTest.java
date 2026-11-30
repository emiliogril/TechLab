package com.techlab.backend.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.techlab.backend.exception.GlobalExceptionHandler;
import com.techlab.backend.service.ProductoService;

@ExtendWith(MockitoExtension.class)
public class ProductoControllerTest {

    private MockMvc mockMvc;

    @Mock
    private ProductoService productoService;

    @InjectMocks
    private ProductoController productoController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(productoController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void testSubirImagenValidaRetorna200YUrlRelativa() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "mouse-test.png",
                "image/png",
                new byte[] { 1, 2, 3, 4 }
        );

        mockMvc.perform(multipart("/api/productos/upload").file(file))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.url", containsString("img/productos/")))
                .andExpect(jsonPath("$.filename", containsString("mouse-test.png")));
    }

    @Test
    void testSubirImagenVaciaRetorna400() throws Exception {
        MockMultipartFile emptyFile = new MockMultipartFile(
                "file",
                "vacio.jpg",
                "image/jpeg",
                new byte[0]
        );

        mockMvc.perform(multipart("/api/productos/upload").file(emptyFile))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("no puede estar vacío")));
    }

    @Test
    void testSubirArchivoFormatoInvalidoRetorna400() throws Exception {
        MockMultipartFile textFile = new MockMultipartFile(
                "file",
                "documento.pdf",
                "application/pdf",
                new byte[] { 1, 2, 3 }
        );

        mockMvc.perform(multipart("/api/productos/upload").file(textFile))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("Solo se admiten")));
    }

    @Test
    void testSubirImagenMayorA5MBRetorna400() throws Exception {
        byte[] oversizedBytes = new byte[6 * 1024 * 1024]; // 6 MB
        MockMultipartFile largeFile = new MockMultipartFile(
                "file",
                "foto-gigante.jpg",
                "image/jpeg",
                oversizedBytes
        );

        mockMvc.perform(multipart("/api/productos/upload").file(largeFile))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("5 MB")));
    }
}
