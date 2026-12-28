-- 1. Число позиций каждого филиала.
SELECT b.address, COUNT(m.product_id) AS positions
FROM branches b LEFT JOIN menu_entries m ON m.branch_id=b.id
GROUP BY b.id, b.address ORDER BY b.address;

-- 2. Состав и сумма демонстрационного заказа.
SELECT o.public_code, i.product_name, i.quantity,
       i.unit_price_kop / 100.0 AS price_rub,
       i.quantity * i.unit_price_kop / 100.0 AS amount_rub
FROM orders o JOIN order_items i ON i.order_id=o.id
ORDER BY o.id,i.id;

-- 3. Сверка стоимости заказа с суммой его строк.
SELECT public_code, stored_total_kop / 100.0 AS stored_rub,
       calculated_total_kop / 100.0 AS calculated_rub
FROM v_order_total_check;

-- 4. Очередь подразделения для бариста.
SELECT public_code,status,scheduled_at,total_kop / 100.0 AS total_rub
FROM orders
WHERE branch_id='gorkogo' AND status IN ('new','preparing','ready')
AND EXISTS (SELECT 1 FROM payments p WHERE p.order_id=orders.id
            AND p.status='succeeded' AND p.amount_kop=orders.total_kop)
ORDER BY created_at;

-- 5. Журнал статусов.
SELECT o.public_code,h.status,h.changed_at
FROM order_status_history h JOIN orders o ON o.id=h.order_id
ORDER BY h.id;

-- 6. Платежи (только имитация провайдера).
SELECT o.public_code,p.external_id,p.provider,p.status,p.amount_kop/100.0 AS amount_rub
FROM payments p JOIN orders o ON o.id=p.order_id;
