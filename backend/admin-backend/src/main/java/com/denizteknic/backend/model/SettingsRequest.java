package com.denizteknic.backend.model;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class SettingsRequest {

    @JsonProperty("id")
    private Integer id;

    @JsonProperty("address")
    private String address;

    @JsonProperty("phone")
    private String phone;

    @JsonProperty("email")
    private String email;

    @JsonProperty("tax_no")
    private String taxNo;

    @JsonProperty("mersis_no")
    private String mersisNo;

    public SettingsRequest() {}

    @JsonCreator
    public SettingsRequest(
            @JsonProperty("id") Integer id,
            @JsonProperty("address") String address,
            @JsonProperty("phone") String phone,
            @JsonProperty("email") String email,
            @JsonProperty("tax_no") String taxNo,
            @JsonProperty("mersis_no") String mersisNo
    ) {
        this.id = id;
        this.address = address;
        this.phone = phone;
        this.email = email;
        this.taxNo = taxNo;
        this.mersisNo = mersisNo;
    }

    @JsonProperty("id")
    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    @JsonProperty("address")
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    @JsonProperty("phone")
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    @JsonProperty("email")
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    @JsonProperty("tax_no")
    public String getTaxNo() { return taxNo; }
    public void setTaxNo(String taxNo) { this.taxNo = taxNo; }

    @JsonProperty("mersis_no")
    public String getMersisNo() { return mersisNo; }
    public void setMersisNo(String mersisNo) { this.mersisNo = mersisNo; }
}
