package com.denizteknic.backend.model;

import java.math.BigDecimal;

public class Contact {

    private Long id;
    private String email;
    private String name;
    private String phone;
    private String province;
    private String district;
    private String type;
    private String model;
    private String msg;
    private BigDecimal price;
    private Boolean sold;
    private Boolean read;
    private String source;
private String created_at; 
private String contact_notes;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }

    public String getProvince() { return province; }
    public void setProvince(String province) { this.province = province; }

    public String getDistrict() { return district; }
    public void setDistrict(String district) { this.district = district; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }

    public String getMsg() { return msg; }
    public void setMsg(String msg) { this.msg = msg; }

    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }

    public Boolean getSold() { return sold; }
    public void setSold(Boolean sold) { this.sold = sold; }

    public Boolean getRead() { return read; }
    public void setRead(Boolean read) { this.read = read; }

    public String getSource() { return source; }
public void setSource(String source) { this.source = source; }

public String getCreated_at() { return created_at; }
public void setCreated_at(String created_at) { this.created_at = created_at; }


public String getContact_notes() { return contact_notes; }
public void setContact_notes(String contact_notes) { this.contact_notes = contact_notes; }
public Object currentUser() {
   
    throw new UnsupportedOperationException("Unimplemented method 'currentUser'");
}

}
