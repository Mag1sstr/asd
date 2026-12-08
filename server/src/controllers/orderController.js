import { pool } from '../db/pool.js';

export const ORDER_STATUSES = ['pending', 'accepted', 'confirmed', 'processing', 'completed', 'rejected', 'cancelled'];

export async function createOrder(req, res) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: cart } = await client.query(
      `SELECT ci.count,p.id,p.name,p.code,p.price FROM cart_items ci
       JOIN products p ON p.id=ci.product_id WHERE ci.user_id=$1 FOR UPDATE`,
      [req.user.id],
    );
    if (!cart.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cart is empty' });
    }
    const b = req.body;
    const { rows } = await client.query(
      `INSERT INTO orders(user_id,phone,area,city,street,house,apartment)
       VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [req.user.id,b.phone || '',b.area || '',b.city || '',b.street || '',b.house || '',b.apartment || ''],
    );
    for (const item of cart) {
      await client.query(
        'INSERT INTO order_items(order_id,product_id,name,code,price,count) VALUES($1,$2,$3,$4,$5,$6)',
        [rows[0].id,item.id,item.name,item.code,item.price,item.count],
      );
    }
    await client.query('DELETE FROM cart_items WHERE user_id=$1', [req.user.id]);
    await client.query('COMMIT');
    res.status(201).json(rows[0].id);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listOrders(req, res) {
  const { rows } = await pool.query(
    `SELECT o.id,extract(epoch from o.created_at)*1000 AS created_at,
     COALESCE(json_agg(json_build_object('count',oi.count,'product',json_build_object(
       'id',oi.product_id,'name',oi.name,'price',oi.price::float8,'code',oi.code)))
       FILTER(WHERE oi.order_id IS NOT NULL),'[]') AS items
     FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
     WHERE o.user_id=$1 GROUP BY o.id ORDER BY o.created_at DESC`,
    [req.user.id],
  );
  res.json(rows);
}

export async function listAdminOrders(_req, res) {
  const { rows } = await pool.query(
    `SELECT o.id, o.status, o.created_at, o.phone, o.area, o.city, o.street, o.house, o.apartment,
      u.first_name, u.last_name, u.email,
      COALESCE(json_agg(json_build_object(
        'name', oi.name, 'code', oi.code, 'count', oi.count, 'price', oi.price::float8
      ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items,
      COALESCE(SUM(oi.price * oi.count), 0)::float8 AS total
     FROM orders o
     JOIN users u ON u.id = o.user_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     GROUP BY o.id, u.id
     ORDER BY o.created_at DESC, o.id DESC`,
  );
  res.json(rows);
}

export async function updateOrderStatus(req, res) {
  const { status } = req.body;
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status', allowed: ORDER_STATUSES });
  }
  const { rows } = await pool.query(
    'UPDATE orders SET status=$1 WHERE id=$2 RETURNING id,status',
    [status, req.params.id],
  );
  if (!rows[0]) return res.status(404).json({ error: 'Order not found' });
  res.json(rows[0]);
}
