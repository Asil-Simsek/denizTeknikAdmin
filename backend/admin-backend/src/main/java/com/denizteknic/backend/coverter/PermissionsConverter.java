    package com.denizteknic.backend.coverter;
    import com.fasterxml.jackson.core.type.TypeReference;
    import com.fasterxml.jackson.databind.ObjectMapper;

    import jakarta.persistence.AttributeConverter;
    import jakarta.persistence.Converter;

    import java.util.HashMap;
    import java.util.Map;

    @Converter(autoApply = false)
    public class PermissionsConverter implements AttributeConverter<Map<String, Boolean>, String> {

        private final ObjectMapper objectMapper = new ObjectMapper();

        @Override
        public String convertToDatabaseColumn(Map<String, Boolean> attribute) {
            try {
                return objectMapper.writeValueAsString(attribute);
            } catch (Exception e) {
                return "{}";
            }
        }

        @Override
        public Map<String, Boolean> convertToEntityAttribute(String dbData) {
            try {
                return objectMapper.readValue(dbData, new TypeReference<Map<String, Boolean>>() {});
            } catch (Exception e) {
                return new HashMap<>();
            }
        }
    }
