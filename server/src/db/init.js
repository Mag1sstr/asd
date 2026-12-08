import bcrypt from "bcryptjs";
import { pool } from "./pool.js";

export async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      is_admin BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL UNIQUE,
      parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, price NUMERIC(12,2) NOT NULL DEFAULT 0,
      available INTEGER NOT NULL DEFAULT 1, code TEXT NOT NULL DEFAULT '',
      manufacturer TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      brand_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      model_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      generation_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      image_url TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS news (
      id SERIAL PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '',
      image_url TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS comments (
      id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, review TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(product_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      count INTEGER NOT NULL CHECK (count > 0), PRIMARY KEY(user_id, product_id)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      phone TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
      street TEXT NOT NULL DEFAULT '', house TEXT NOT NULL DEFAULT '', apartment TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      name TEXT NOT NULL, code TEXT NOT NULL DEFAULT '', price NUMERIC(12,2) NOT NULL,
      count INTEGER NOT NULL CHECK (count > 0)
    );
    CREATE TABLE IF NOT EXISTS inquiries (
      id SERIAL PRIMARY KEY, name TEXT NOT NULL, tel TEXT NOT NULL, email TEXT NOT NULL,
      message TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  // Additive migration for existing Neon databases; legacy columns remain supported.
  await pool.query(`
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS oem_number TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'new';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty_months INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS weight_kg NUMERIC(8,3);
    ALTER TABLE products ADD COLUMN IF NOT EXISTS specifications JSONB NOT NULL DEFAULT '{}'::jsonb;
    CREATE TABLE IF NOT EXISTS product_vehicle_compatibility (
      id SERIAL PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      make TEXT NOT NULL, model TEXT NOT NULL, generation TEXT NOT NULL DEFAULT '',
      year_from SMALLINT, year_to SMALLINT, engine TEXT NOT NULL DEFAULT '', UNIQUE(product_id,make,model,generation,year_from,year_to,engine)
    );
    CREATE INDEX IF NOT EXISTS products_category_idx ON products(category_id);
    CREATE INDEX IF NOT EXISTS products_price_idx ON products(price);
    CREATE INDEX IF NOT EXISTS product_vehicle_lookup_idx ON product_vehicle_compatibility(make,model,generation);
  `);
}

async function ensureCategory(name, parentId = null) {
  const { rows } = await pool.query(
    "INSERT INTO categories(name,parent_id) VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET parent_id=COALESCE(EXCLUDED.parent_id,categories.parent_id) RETURNING id",
    [name, parentId],
  );
  return rows[0].id;
}

async function ensureProduct(product) {
  const found = await pool.query("SELECT id FROM products WHERE code=$1", [
    product.code,
  ]);
  if (found.rows[0]) {
    await pool.query(`UPDATE products SET name=$1,price=$2,manufacturer=$3,description=$4,category_id=$5,brand_id=$6,model_id=$7,generation_id=$8,image_url=$9,oem_number=$10,position=$11,warranty_months=$12,specifications=$13::jsonb WHERE id=$14`, [product.name,product.price,product.manufacturer,product.description,product.categoryId,product.brandId,product.modelId,product.generationId,product.imageUrl,product.oem,product.position,product.warranty,JSON.stringify(product.specifications || {}),found.rows[0].id]);
    return found.rows[0].id;
  }
  const { rows } = await pool.query(
    `INSERT INTO products(name,price,available,code,manufacturer,description,category_id,brand_id,model_id,generation_id,image_url,oem_number,position,warranty_months,specifications)
     VALUES($1,$2,8,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb) RETURNING id`,
    [
      product.name,
      product.price,
      product.code,
      product.manufacturer,
      product.description,
      product.categoryId,
      product.brandId,
      product.modelId,
      product.generationId,
      product.imageUrl, product.oem, product.position, product.warranty, JSON.stringify(product.specifications || {}),
    ],
  );
  return rows[0].id;
}

export async function seedDemoData() {
  if (process.env.SEED_DEMO_DATA === "false") return;

  const adminEmail = (
    process.env.ADMIN_EMAIL || "admin@example.com"
  ).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123!";
  const adminHash = await bcrypt.hash(adminPassword, 10);
  await pool.query(
    `INSERT INTO users(first_name,last_name,email,password_hash,is_admin)
     VALUES('Demo','Admin',$1,$2,TRUE)
     ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,is_admin=TRUE`,
    [adminEmail, adminHash],
  );

  const demoEmail = "demo@example.com";
  const demoHash = await bcrypt.hash("Demo123!", 10);
  const { rows: demoUsers } = await pool.query(
    `INSERT INTO users(first_name,last_name,email,password_hash)
     VALUES('Demo','Customer',$1,$2) ON CONFLICT(email) DO NOTHING RETURNING id`,
    [demoEmail, demoHash],
  );
  const { rows: demoUserRows } = demoUsers.length
    ? { rows: demoUsers }
    : await pool.query("SELECT id FROM users WHERE email=$1", [demoEmail]);

  const category = await ensureCategory("Автозапчасти");
  const brand = await ensureCategory("Toyota");
  const model = await ensureCategory("Corolla", brand);
  const generation = await ensureCategory("E150", model);
  const vehicle = { make: "Toyota", model: "Corolla", generation: "E150", yearFrom: 2007, yearTo: 2013, engine: "1.6 1ZR-FE" };
  const demoProducts = [
    {name:"Передние тормозные колодки Akebono",price:18500,code:"AKE-A-1ZR",manufacturer:"Akebono",description:"Комплект передних колодок с низким уровнем пыли и стабильным торможением.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80",oem:"04465-02220",position:"Передняя ось",warranty:12,specifications:{material:"Керамика",axle:"Передняя",set:"4 шт."}},
    {name:"Масляный фильтр Denso",price:4600,code:"DEN-OF-021",manufacturer:"Denso",description:"Фильтр тонкой очистки для планового ТО двигателя.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1635784063387-231c4fa3ab40?auto=format&fit=crop&w=900&q=80",oem:"90915-YZZJ1",position:"Двигатель",warranty:6,specifications:{thread:"3/4-16 UNF",height:"76 мм"}},
    {name:"Воздушный фильтр двигателя",price:7200,code:"TOY-AF-150",manufacturer:"Toyota",description:"Фильтрующий элемент для защиты двигателя от пыли.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=900&q=80",oem:"17801-22020",position:"Двигатель",warranty:6,specifications:{length:"278 мм",width:"192 мм"}},
    {name:"Свечи зажигания Denso Iridium",price:6900,code:"DEN-IK20-4",manufacturer:"Denso",description:"Иридиевые свечи для ровного запуска и стабильной работы мотора. Цена за штуку.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80",oem:"IK20",position:"Двигатель",warranty:12,specifications:{electrode:"Иридий",gap:"1.1 мм"}},
    {name:"Щётка стеклоочистителя 600 мм",price:6200,code:"BOS-AER-600",manufacturer:"Bosch",description:"Бескаркасная щётка с равномерным прилеганием к стеклу.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80",oem:"",position:"Водительская",warranty:12,specifications:{length:"600 мм",mount:"Hook"}},
    {name:"Передний амортизатор KYB Excel-G",price:42800,code:"KYB-339701",manufacturer:"KYB",description:"Газомасляный амортизатор для восстановления комфорта и управляемости.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80",oem:"48520-09U90",position:"Передняя ось, левый",warranty:24,specifications:{type:"Газомасляный",axle:"Передняя"}},
    {name:"Комплект сцепления Exedy",price:89500,code:"EXE-TYKC202",manufacturer:"Exedy",description:"Комплект сцепления для механической коробки передач.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=900&q=80",oem:"TYK-202",position:"Трансмиссия",warranty:12,specifications:{diameter:"212 мм",kit:"Корзина, диск, подшипник"}},
    {name:"Салонный фильтр угольный",price:5800,code:"DENSO-DCC1014",manufacturer:"Denso",description:"Угольный фильтр уменьшает пыль и запахи в салоне.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80",oem:"87139-30040",position:"Салон",warranty:6,specifications:{type:"Угольный",length:"215 мм"}},
    {name:"Передний ступичный подшипник NSK",price:32700,code:"NSK-40BWD12",manufacturer:"NSK",description:"Подшипник ступицы с интегрированным датчиком ABS.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80",oem:"43550-02090",position:"Передняя ось",warranty:12,specifications:{abs:"Есть",innerDiameter:"40 мм"}},
    {name:"Термостат двигателя",price:12400,code:"AIS-TOY-88",manufacturer:"Aisin",description:"Термостат поддерживает рабочую температуру двигателя.",categoryId:category,brandId:brand,modelId:model,generationId:generation,imageUrl:"https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=900&q=80",oem:"90916-03100",position:"Система охлаждения",warranty:12,specifications:{openingTemperature:"88 °C"}}
  ];
  const productIds = [];
  for (const product of demoProducts) {
    const id = await ensureProduct(product);
    productIds.push(id);
    await pool.query(`INSERT INTO product_vehicle_compatibility(product_id,make,model,generation,year_from,year_to,engine) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`, [id,vehicle.make,vehicle.model,vehicle.generation,vehicle.yearFrom,vehicle.yearTo,vehicle.engine]);
  }

  const demoUserId = demoUserRows[0].id;
  const commentProductId = productIds[0];
  await pool.query(
    `INSERT INTO comments(product_id,user_id,review) VALUES($1,$2,$3)
     ON CONFLICT(product_id,user_id) DO NOTHING`,
    [
      commentProductId,
      demoUserId,
      "Тестовый комментарий: товар соответствует описанию.",
    ],
  );
  await pool.query(
    `INSERT INTO cart_items(user_id,product_id,count) VALUES($1,$2,2)
     ON CONFLICT(user_id,product_id) DO NOTHING`,
    [demoUserId, productIds[1]],
  );
  const existingDemoOrder = await pool.query(
    "SELECT id FROM orders WHERE user_id=$1 AND phone=$2",
    [demoUserId, "DEMO-SEED-ORDER"],
  );
  if (!existingDemoOrder.rows.length) {
    const { rows: order } = await pool.query(
      `INSERT INTO orders(user_id,phone,area,city,street,house,apartment)
       VALUES($1,'DEMO-SEED-ORDER','Demo region','Demo city','Test street','1','1') RETURNING id`,
      [demoUserId],
    );
    await pool.query(
      "INSERT INTO order_items(order_id,product_id,name,code,price,count) SELECT $1,id,name,code,price,1 FROM products WHERE id=$2",
      [order[0].id, productIds[2]],
    );
  }

  const articles = [
    [
      "Тормозные колодки: как выбрать комплект и когда менять",
      "Скрип, вибрация при торможении и увеличившийся тормозной путь — повод проверить колодки. Подбирайте комплект по VIN, оси и каталожному номеру: внешне похожие детали могут отличаться формой и датчиком износа. Меняйте колодки на одной оси парой и проверяйте состояние дисков.",
      "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1200&q=80",
    ],
    [
      "Подготовка автомобиля к зиме: чек-лист расходников",
      "До холодов проверьте аккумулятор, тормозную систему, зимние шины и стеклоочистители. Замените загрязнённый салонный фильтр, проверьте плотность антифриза и запас омывающей жидкости. При покупке деталей сверяйте применимость по VIN и году выпуска.",
      "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1200&q=80",
    ],
    [
      "Масло и фильтры: интервалы обслуживания без ошибок",
      "Интервал замены масла зависит от допуска производителя, режима движения и условий эксплуатации. Вместе с маслом устанавливайте новый фильтр и проверяйте уплотнение сливной пробки. Воздушный и салонный фильтры осматривайте на каждом плановом ТО.",
      "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1200&q=80",
    ],
  ];
  for (const [title, content, imageUrl] of articles) {
    await pool.query(
      "INSERT INTO news(title,content,image_url) SELECT $1,$2,$3 WHERE NOT EXISTS (SELECT 1 FROM news WHERE title=$1)",
      [title, content, imageUrl],
    );
    await pool.query("UPDATE news SET content=$2,image_url=$3 WHERE title=$1 AND (image_url IS NULL OR image_url='')", [title,content,imageUrl]);
  }
}
