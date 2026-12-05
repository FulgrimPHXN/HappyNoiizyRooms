CREATE TABLE item_templates (
    id UUID PRIMARY KEY,
    version BIGINT NOT NULL,
    owner_id UUID NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(4000) NOT NULL,
    category VARCHAR(60) NOT NULL
);
CREATE INDEX idx_item_templates_name ON item_templates(name, id);
