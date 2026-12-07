package com.denizteknic.backend.model;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class DisabledRegion {
    private Integer id; 
    private String province;
    private String district;
    private boolean enabled;

    public DisabledRegion() {}

    public DisabledRegion(String province, String district, boolean enabled) {
        this.province = province;
        this.district = district;
        this.enabled = enabled;
    }

    // Getters and Setters
        // Getters & Setters
    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    // diğerleri zaten vardı

    public String getProvince() { return province; }
    public void setProvince(String province) { this.province = province; }

    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
}
