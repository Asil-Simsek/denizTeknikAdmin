package com.denizteknic.backend.controller;
import com.denizteknic.backend.security.JWTUtil;

import com.denizteknic.backend.model.DisabledRegion;
import com.denizteknic.backend.service.DisabledRegionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("/api/disabled-regions")
@CrossOrigin
public class DisabledRegionController {

    private final JWTUtil jwtUtil;
    private final DisabledRegionService regionService;

    @Autowired
    public DisabledRegionController(DisabledRegionService regionService, JWTUtil jwtUtil) {
        this.regionService = regionService;
        this.jwtUtil = jwtUtil;
    }

 @PostMapping
public Mono<DisabledRegion> addRegion(
        @RequestBody DisabledRegion region,
        @CookieValue(name = "token", required = false) String token) {

    String currentUser = (token != null && jwtUtil.isTokenValid(token))
            ? jwtUtil.extractUsername(token)
            : "system";

    return regionService.addRegion(region, currentUser);
}

@PatchMapping
public Mono<DisabledRegion> updateRegion(
        @RequestBody DisabledRegion region,
        @CookieValue(name = "token", required = false) String token) {

    String currentUser = (token != null && jwtUtil.isTokenValid(token))
            ? jwtUtil.extractUsername(token)
            : "system";

    return regionService.updateRegion(region, currentUser);
}

    @DeleteMapping
    public Mono<String> deleteRegion(@RequestParam String province,
                                     @RequestParam String district,
                                     @CookieValue(name = "token", required = false) String token) {
        String currentUser = (token != null && jwtUtil.isTokenValid(token))
                ? jwtUtil.extractUsername(token)
                : "system";
        return regionService.deleteRegion(province, district, currentUser);
    }

 

    @GetMapping
    public Flux<DisabledRegion> getAllRegions() {
        return regionService.getAllRegions();
    }
}
