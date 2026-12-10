-- Production orders schema
-- Kept to portable SQL so it moves to PostgreSQL with small edits:
--   id INTEGER PRIMARY KEY      - id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY
--   due_date TEXT ('YYYY-MM-DD') - due_date DATE
--   created_at TEXT              - created_at TIMESTAMPTZ
CREATE TABLE
    IF NOT EXISTS production_orders (
        id INTEGER PRIMARY KEY,
        product_name TEXT NOT NULL CHECK (length (trim(product_name)) > 0),
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
        due_date TEXT NOT NULL, -- ISO date: 'YYYY-MM-DD'
        priority_score INTEGER NOT NULL DEFAULT 0 CHECK (priority_score BETWEEN 0 AND 100),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP -- UTC 'YYYY-MM-DD HH:MM:SS'
    );

CREATE INDEX IF NOT EXISTS idx_production_orders_status ON production_orders (status);

CREATE INDEX IF NOT EXISTS idx_production_orders_due_date ON production_orders (due_date);