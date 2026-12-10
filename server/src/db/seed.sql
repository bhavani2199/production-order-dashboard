-- Sample manufacturing orders covering all three statuses.
-- Due dates are relative to today so the demo always shows a mix of
-- overdue, due-soon and later orders. priority_score is left at its default
-- (0) here; db/index.js fills it in with calculatePriorityScore() after seeding.
-- (PostgreSQL equivalent of date('now', 'localtime', '+3 days') is CURRENT_DATE + 3.)
INSERT INTO
    production_orders (product_name, quantity, status, due_date)
VALUES
    (
        'PCB Assembly - Smart Meter',
        500,
        'Pending',
        date ('now', 'localtime', '+3 days')
    ),
    (
        'Power Adapter 12V',
        120,
        'Pending',
        date ('now', 'localtime', '-2 days')
    ),
    (
        'LED Driver Board',
        1500,
        'In Progress',
        date ('now', 'localtime', '+7 days')
    ),
    (
        'USB-C Charging Module',
        40,
        'In Progress',
        date ('now', 'localtime', '+20 days')
    ),
    (
        'Sensor Housing Unit',
        2000,
        'Completed',
        date ('now', 'localtime', '-10 days')
    );
