package com.yuexi.jadestore.catalog;

import com.yuexi.jadestore.catalog.ProductDtos.PaginatedResponse;
import com.yuexi.jadestore.catalog.ProductDtos.ProductResponse;
import com.yuexi.jadestore.catalog.ProductDtos.ShippingZoneDto;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/v1")
public class PublicCatalogController {

    private final ProductRepository productRepository;

    public PublicCatalogController(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @GetMapping("/products")
    public PaginatedResponse<ProductResponse> listProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String material,
            @RequestParam(required = false) Boolean isUnique,
            @RequestParam(required = false) Long maxPriceCentsUsd,
            @RequestParam(defaultValue = "true") boolean includeSoldArchive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return productRepository.searchCatalog(
                q, category, material, isUnique, maxPriceCentsUsd,
                includeSoldArchive, false, null, page, size
        );
    }

    @GetMapping("/products/{slug}")
    public ProductResponse getProductBySlug(@PathVariable String slug) {
        return productRepository.findBySlug(slug, false)
                .orElseThrow(() -> new NoSuchElementException("Product not found: " + slug));
    }

    @GetMapping("/shipping-zones")
    public List<ShippingZoneDto> listShippingZones() {
        return productRepository.findEnabledShippingZones();
    }
}
