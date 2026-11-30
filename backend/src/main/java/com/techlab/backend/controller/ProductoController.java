package com.techlab.backend.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.techlab.backend.producto.Producto;
import com.techlab.backend.service.ProductoService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/productos")
@CrossOrigin(origins = {
        "http://127.0.0.1:5500",
        "http://localhost:5500"
})
public class ProductoController {

    private final ProductoService productoService;

    public ProductoController(ProductoService productoService) {
        this.productoService = productoService;
    }

    @GetMapping
    public List<Producto> listarProductos() {
        return productoService.listarProductos();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Producto guardarProducto(@Valid @RequestBody Producto producto) {
        return productoService.guardarProducto(producto);
    }

    @GetMapping("/{id}")
    public Producto buscarProductoPorId(@PathVariable Long id) {
        return productoService.buscarProductoPorId(id);
    }

    @GetMapping("/buscar")
    public List<Producto> buscarProductoPorNombre(@RequestParam String nombre) {
        return productoService.buscarProductoPorNombre(nombre);
    }

    @GetMapping("/categoria/{categoria}")
    public List<Producto> buscarProductoPorCategoria(@PathVariable String categoria) {
        return productoService.buscarProductoPorCategoria(categoria);
    }

    @GetMapping("/stock-bajo")
    public List<Producto> listarProductosConStockBajo() {
        return productoService.listarProductosConStockBajo();
    }

    @DeleteMapping("/{id}")
    public void eliminarProducto(@PathVariable Long id) {
        productoService.eliminarProducto(id);
    }

    @PutMapping("/{id}")
    public Producto actualizarProducto(@PathVariable Long id, @Valid @RequestBody Producto producto) {
        return productoService.actualizarProducto(id, producto);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> subirImagen(@RequestParam("file") MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "El archivo de imagen no puede estar vacío."));
        }

        String contentType = file.getContentType();
        boolean validContentType = contentType != null && (
                contentType.equalsIgnoreCase("image/jpeg") ||
                contentType.equalsIgnoreCase("image/png") ||
                contentType.equalsIgnoreCase("image/webp")
        );

        String originalFilename = file.getOriginalFilename();
        String lowerFilename = originalFilename != null ? originalFilename.toLowerCase() : "";
        boolean validExtension = lowerFilename.endsWith(".jpg") ||
                lowerFilename.endsWith(".jpeg") ||
                lowerFilename.endsWith(".png") ||
                lowerFilename.endsWith(".webp");

        if (!validContentType && !validExtension) {
            return ResponseEntity.badRequest().body(Map.of("error", "Formato inválido. Solo se admiten archivos JPG, PNG o WEBP."));
        }

        if (file.getSize() > 5 * 1024 * 1024) {
            return ResponseEntity.badRequest().body(Map.of("error", "La imagen no debe superar los 5 MB."));
        }

        try {
            Path currentDir = Paths.get("").toAbsolutePath();
            Path imgDir;
            if (Files.exists(currentDir.resolve("img"))) {
                imgDir = currentDir.resolve("img/productos");
            } else if (currentDir.getParent() != null && Files.exists(currentDir.getParent().resolve("img"))) {
                imgDir = currentDir.getParent().resolve("img/productos");
            } else {
                imgDir = currentDir.resolve("img/productos");
            }

            Files.createDirectories(imgDir);

            String extension = "";
            if (originalFilename != null && originalFilename.contains(".")) {
                extension = originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase();
            } else {
                if ("image/png".equalsIgnoreCase(contentType)) extension = ".png";
                else if ("image/webp".equalsIgnoreCase(contentType)) extension = ".webp";
                else extension = ".jpg";
            }

            String baseName = originalFilename != null
                    ? originalFilename.replaceAll("[^a-zA-Z0-9.-]", "_")
                    : "producto" + extension;
            if (baseName.contains(".")) {
                baseName = baseName.substring(0, baseName.lastIndexOf("."));
            }

            String newFilename = System.currentTimeMillis() + "_" + baseName + extension;
            Path destination = imgDir.resolve(newFilename);

            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);

            String relativeUrl = "img/productos/" + newFilename;
            return ResponseEntity.ok(Map.of("url", relativeUrl, "filename", newFilename));
        } catch (IOException e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "No se pudo guardar la imagen: " + e.getMessage()));
        }
    }
}
