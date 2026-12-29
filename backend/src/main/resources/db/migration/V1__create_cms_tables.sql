-- Flyway runs before Hibernate (ddl-auto: update), so the tables that V2 and V3
-- seed must already exist on an empty database.
CREATE TABLE IF NOT EXISTS cms_services (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(512) NOT NULL,
    description TEXT NOT NULL,
    price VARCHAR(128) NOT NULL,
    image_url VARCHAR(1024),
    duration_minutes INT,
    sort_order INT NOT NULL,
    visible BIT(1) NOT NULL
);

CREATE TABLE IF NOT EXISTS gallery_items (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(16) NOT NULL,
    url VARCHAR(1024) NOT NULL,
    caption VARCHAR(512),
    sort_order INT NOT NULL,
    visible BIT(1) NOT NULL
);
