package com.yuexi.jadestore.catalog;

import com.yuexi.jadestore.catalog.ProductDtos.AdminProductUpsertRequest;
import com.yuexi.jadestore.catalog.ProductDtos.InventoryAdjustRequest;
import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.catalog.ProductDtos.ProductResponse;
import com.yuexi.jadestore.catalog.ProductDtos.StatusPatchRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/admin/products")
public class AdminCatalogController {

    private final ProductRepository productRepository;
    private final ProductValidationService validationService;

    public AdminCatalogController(
            ProductRepository productRepository,
            ProductValidationService validationService
    ) {
        this.productRepository = productRepository;
        this.validationService = validationService;
    }

    @GetMapping
    public PaginatedResponse<ProductResponse> listAdminProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return productRepository.searchCatalog(
                q, null, null, null, null, true, true, status, page, size
        );
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse createProduct(
            @Valid @RequestBody AdminProductUpsertRequest request,
            Authentication authentication
    ) {
        boolean hasReadyPhoto = request.media() != null && request.media().stream()
                .anyMatch(m -> "IMAGE".equalsIgnoreCase(m.mediaType())
                        && (m.status() == null || "READY".equalsIgnoreCase(m.status())));
        AdminProductUpsertRequest validated = validationService.sanitizeAndValidate(request, hasReadyPhoto);
        return productRepository.createProduct(validated, authentication.getName());
    }

    @PutMapping("/{id}")
    public ProductResponse updateProduct(
            @PathVariable UUID id,
            @Valid @RequestBody AdminProductUpsertRequest request,
            Authentication authentication
    ) {
        boolean hasReadyPhoto = request.media() != null
                ? request.media().stream().anyMatch(m -> "IMAGE".equalsIgnoreCase(m.mediaType())
                        && (m.status() == null || "READY".equalsIgnoreCase(m.status())))
                : productRepository.hasReadyPhoto(id);
        AdminProductUpsertRequest validated = validationService.sanitizeAndValidate(request, hasReadyPhoto);
        return productRepository.updateProduct(id, validated, authentication.getName());
    }

    @PatchMapping("/{id}/status")
    public ProductResponse updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody StatusPatchRequest request,
            Authentication authentication
    ) {
        return productRepository.updateStatus(id, request.status(), authentication.getName());
    }

    @PostMapping("/{id}/inventory")
    public ProductResponse adjustInventory(
            @PathVariable UUID id,
            @Valid @RequestBody InventoryAdjustRequest request,
            Authentication authentication
    ) {
        return productRepository.adjustInventory(id, request, authentication.getName());
    }
}
