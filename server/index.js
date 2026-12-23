import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';

const app = express();
const port = Number(process.env.PORT || 3001);
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const authKey = process.env.SUPABASE_ANON_KEY || serviceRoleKey;
const isExampleValue = (value) => /your_project_ref|your_[a-z0-9_]*(?:key|ref)|replace_me|placeholder/i.test(value || '');
const hasSupabaseUrl = Boolean(supabaseUrl && !isExampleValue(supabaseUrl));
const supabase = hasSupabaseUrl && serviceRoleKey && !isExampleValue(serviceRoleKey)
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;
const authSupabase = hasSupabaseUrl && authKey && !isExampleValue(authKey)
  ? createClient(supabaseUrl, authKey, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '100kb' }));

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function database() {
  if (!supabase) {
    throw new ApiError(503, 'Supabase is not configured. Replace the example URL and server keys in .env with values from your Supabase project.');
  }
  return supabase;
}

async function result(query, message = 'The database request failed.') {
  const { data, error } = await query;
  if (error) {
    console.error(message, error.message);
    throw new ApiError(500, message);
  }
  return data;
}

const route = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const requireAuth = route(async (req, _res, next) => {
  database();
  if (!authSupabase) throw new ApiError(503, 'Set SUPABASE_ANON_KEY in .env to enable OTP authentication.');
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) throw new ApiError(401, 'Sign in with your account to continue.');
  const { data, error } = await authSupabase.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, 'Your sign-in has expired. Please sign in again.');
  req.user = data.user;
  next();
});

async function profileFor(userId) {
  return result(
    database().from('profiles').select('*').eq('id', userId).maybeSingle(),
    'Could not load your account.',
  );
}

const requireRole = (...roles) => route(async (req, _res, next) => {
  const profile = await profileFor(req.user.id);
  if (!profile) throw new ApiError(403, 'Finish setting up your account before continuing.');
  if (!roles.includes(profile.role)) throw new ApiError(403, 'Your account does not have permission to do that.');
  req.profile = profile;
  next();
});

async function farmerFor(userId) {
  const farmer = await result(
    database().from('farmers').select('*').eq('user_id', userId).maybeSingle(),
    'Could not load your farm profile.',
  );
  if (!farmer) throw new ApiError(404, 'Finish setting up your farm profile first.');
  return farmer;
}

function messageFromRpc(error, fallback) {
  if (error.code === 'P0002') return new ApiError(404, error.message);
  if (error.code === '22023') return new ApiError(400, error.message);
  if (error.code === 'P0001') return new ApiError(409, error.message);
  console.error(fallback, error.message);
  return new ApiError(500, fallback);
}

function validId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'The requested ID is invalid.');
  return id;
}

app.get('/api/health', route(async (_req, res) => {
  if (!supabase) {
    return res.status(503).json({
      status: 'not_configured',
      error: 'Replace the example SUPABASE_URL and server keys in .env with values from your Supabase project.',
    });
  }
  await result(supabase.from('categories').select('slug').limit(1), 'Cannot connect to Supabase. Run supabase/schema.sql.');
  res.json({ status: 'ok', database: 'supabase' });
}));

app.get('/api/categories', route(async (_req, res) => {
  const categories = await result(
    database().from('categories').select('slug,name').eq('active', true).order('name'),
    'Could not load produce categories.',
  );
  res.json(categories);
}));

app.get('/api/products', route(async (req, res) => {
  const client = database();
  let query = client.from('market_products').select('*')
    .eq('farmer_verified', true)
    .eq('active', true)
    .eq('moderation_status', 'approved');
  if (req.query.category && req.query.category !== 'All produce') query = query.eq('category', req.query.category);
  if (req.query.organic === 'true') query = query.eq('farming_method', 'organic');
  if (req.query.location) query = query.ilike('location', `%${String(req.query.location).slice(0, 100)}%`);
  if (req.query.minPrice !== undefined && Number.isFinite(Number(req.query.minPrice))) query = query.gte('price', Number(req.query.minPrice));
  if (req.query.maxPrice !== undefined && Number.isFinite(Number(req.query.maxPrice))) query = query.lte('price', Number(req.query.maxPrice));
  if (req.query.harvestedToday === 'true') query = query.eq('harvest_date', new Date().toISOString().slice(0, 10));
  const sort = req.query.sort;
  if (sort === 'price-low') query = query.order('price', { ascending: true });
  else if (sort === 'price-high') query = query.order('price', { ascending: false });
  else query = query.order('created_at', { ascending: false });
  let products = await result(query.limit(200), 'Could not load products.');
  if (req.query.search) {
    const search = String(req.query.search).trim().toLowerCase();
    products = products.filter((item) =>
      `${item.name} ${item.farm_name} ${item.location} ${item.category}`.toLowerCase().includes(search));
  }
  if (req.query.minRating !== undefined && Number.isFinite(Number(req.query.minRating))) {
    products = products.filter((item) => Number(item.rating) >= Number(req.query.minRating));
  }
  res.json(products);
}));

app.get('/api/products/:id/reviews', route(async (req, res) => {
  const reviews = await result(
    database().from('reviews')
      .select('id,customer_name,rating,comment,created_at')
      .eq('product_id', validId(req.params.id))
      .order('created_at', { ascending: false })
      .limit(50),
    'Could not load product reviews.',
  );
  res.json(reviews);
}));

app.post('/api/products/:id/reviews', requireAuth, requireRole('customer'), route(async (req, res) => {
  const productId = validId(req.params.id);
  const rating = Number(req.body.rating);
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim().slice(0, 2000) : '';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ApiError(400, 'Choose a rating from 1 to 5.');
  const client = database();
  const purchased = await result(
    client.from('order_items').select('id,orders!inner(user_id)')
      .eq('product_id', productId).eq('status', 'delivered')
      .eq('orders.user_id', req.user.id).limit(1),
    'Could not verify the completed order.',
  );
  if (!purchased.length) throw new ApiError(403, 'You can review produce after its order is delivered.');
  const review = await result(
    client.from('reviews').upsert({
      product_id: productId,
      user_id: req.user.id,
      customer_name: req.profile.full_name,
      rating,
      comment,
    }, { onConflict: 'product_id,user_id' }).select().single(),
    'Could not save your review.',
  );
  res.status(201).json(review);
}));

app.get('/api/profile', requireAuth, route(async (req, res) => {
  const profile = await profileFor(req.user.id);
  if (!profile) throw new ApiError(404, 'Set up your account to continue.');
  if (profile.role === 'farmer') profile.farmer = await farmerFor(req.user.id);
  res.json(profile);
}));

app.post('/api/profile', requireAuth, route(async (req, res) => {
  const client = database();
  const existing = await profileFor(req.user.id);
  const metadata = req.user.user_metadata || {};
  const requestedRole = metadata.role === 'farmer' ? 'farmer' : 'customer';
  if (existing && existing.role !== requestedRole && existing.role !== 'admin') {
    throw new ApiError(409, 'This account is already registered with a different account type.');
  }
  const role = existing?.role || requestedRole;
  const fullName = String(metadata.full_name || req.user.phone || req.user.email || '').trim().slice(0, 120);
  const phoneValue = String(metadata.contact_phone || req.user.phone || '').trim().slice(0, 30);
  const phone = phoneValue || null;
  const profile = await result(
    client.from('profiles').upsert({
      id: req.user.id,
      role,
      full_name: existing?.full_name || fullName,
      phone,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' }).select().single(),
    'Could not create your account profile.',
  );

  if (role === 'farmer') {
    const farm = await result(
      client.from('farmers').select('id').eq('user_id', req.user.id).maybeSingle(),
      'Could not check your farm profile.',
    );
    if (!farm) {
      const farmName = String(metadata.farm_name || '').trim().slice(0, 120);
      const location = String(metadata.location || '').trim().slice(0, 160);
      if (!farmName || !location) throw new ApiError(400, 'Sign out and register again with your farm name and location.');
      await result(
        client.from('farmers').upsert({
          user_id: req.user.id,
          farm_name: farmName,
          owner_name: fullName,
          phone,
          location,
          farming_method: metadata.farming_method === 'organic' ? 'organic' : 'conventional',
        }, { onConflict: 'user_id', ignoreDuplicates: true }),
        'Could not create your farm profile.',
      );
    }
  }
  if (profile.role === 'farmer') profile.farmer = await farmerFor(req.user.id);
  res.status(existing ? 200 : 201).json(profile);
}));

app.patch('/api/profile/farm', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const patch = {};
  for (const field of ['farm_name', 'owner_name', 'location', 'farm_photo_url']) {
    if (typeof req.body[field] === 'string') patch[field] = req.body[field].trim().slice(0, field === 'farm_photo_url' ? 1000 : 160);
  }
  if (['organic', 'conventional'].includes(req.body.farming_method)) patch.farming_method = req.body.farming_method;
  if (!Object.keys(patch).length) throw new ApiError(400, 'Enter at least one farm profile field to update.');
  patch.updated_at = new Date().toISOString();
  const updated = await result(
    database().from('farmers').update(patch).eq('id', farmer.id).select().single(),
    'Could not update your farm profile.',
  );
  res.json(updated);
}));

app.get('/api/farmer/products', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const products = await result(
    database().from('products').select('*').eq('farmer_id', farmer.id).order('created_at', { ascending: false }),
    'Could not load your product listings.',
  );
  res.json(products);
}));

app.post('/api/products', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const { name, category, image_url, price, unit, available_quantity, minimum_order, harvest_date, is_upcoming_harvest, farming_method, description } = req.body;
  if (!name?.trim() || !category || !price || !unit?.trim() || available_quantity === undefined || !harvest_date) {
    throw new ApiError(400, 'Name, category, price, unit, quantity, and harvest date are required.');
  }
  const product = await result(
    database().from('products').insert({
      farmer_id: farmer.id,
      name: name.trim().slice(0, 120),
      category,
      image_url: image_url || '',
      price: Number(price),
      unit: unit.trim().slice(0, 30),
      available_quantity: Number(available_quantity),
      minimum_order: Number(minimum_order || 1),
      harvest_date,
      is_upcoming_harvest: Boolean(is_upcoming_harvest),
      farming_method: farming_method === 'organic' ? 'organic' : 'conventional',
      description: typeof description === 'string' ? description.trim().slice(0, 2000) : '',
      moderation_status: 'pending',
    }).select().single(),
    'Could not create the product listing.',
  );
  res.status(201).json(product);
}));

app.patch('/api/products/:id', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const patch = {};
  const fields = ['name', 'category', 'image_url', 'price', 'unit', 'available_quantity', 'minimum_order', 'harvest_date', 'is_upcoming_harvest', 'farming_method', 'description', 'active'];
  for (const field of fields) if (req.body[field] !== undefined) patch[field] = req.body[field];
  if (!Object.keys(patch).length) throw new ApiError(400, 'Enter at least one listing field to update.');
  patch.moderation_status = 'pending';
  patch.updated_at = new Date().toISOString();
  const product = await result(
    database().from('products').update(patch).eq('id', validId(req.params.id))
      .eq('farmer_id', farmer.id).select().maybeSingle(),
    'Could not update the product listing.',
  );
  if (!product) throw new ApiError(404, 'That product listing was not found on your farm.');
  res.json(product);
}));

app.get('/api/farmer/dashboard', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const client = database();
  const products = await result(client.from('products').select('id').eq('farmer_id', farmer.id), 'Could not load farm listings.');
  const productIds = products.map((product) => product.id);
  let items = [];
  if (productIds.length) {
    items = await result(
      client.from('order_items').select('id,order_id,quantity,unit_price,status')
        .in('product_id', productIds),
      'Could not load farm earnings.',
    );
  }
  const delivered = items.filter((item) => item.status === 'delivered');
  res.json({
    farmer,
    earnings: delivered.reduce((total, item) => total + Number(item.unit_price) * item.quantity, 0),
    pending_orders: items.filter((item) => item.status === 'pending').length,
    customer_count: new Set(delivered.map((item) => item.order_id)).size,
    product_count: products.length,
  });
}));

app.get('/api/orders', requireAuth, requireRole('customer', 'farmer'), route(async (req, res) => {
  const client = database();
  let orderQuery;
  let farmerProductIds = null;
  if (req.query.scope === 'farmer') {
    if (req.profile.role !== 'farmer') throw new ApiError(403, 'Only farmers can view farm orders.');
    const farmer = await farmerFor(req.user.id);
    const products = await result(client.from('products').select('id').eq('farmer_id', farmer.id), 'Could not load farm listings.');
    farmerProductIds = products.map((product) => product.id);
    if (!farmerProductIds.length) return res.json([]);
    const farmerItems = await result(
      client.from('order_items').select('order_id').in('product_id', farmerProductIds),
      'Could not load farm orders.',
    );
    const orderIds = [...new Set(farmerItems.map((item) => item.order_id))];
    if (!orderIds.length) return res.json([]);
    orderQuery = client.from('orders').select('*').in('id', orderIds).order('created_at', { ascending: false }).limit(100);
  } else {
    if (req.profile.role !== 'customer') throw new ApiError(403, 'Only customers can view their personal orders.');
    orderQuery = client.from('orders').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100);
  }
  const orders = await result(orderQuery, 'Could not load orders.');
  if (!orders.length) return res.json([]);
  let itemQuery = client.from('order_items')
    .select('id,order_id,product_id,quantity,unit_price,status,products(name,unit,farmers(farm_name))')
    .in('order_id', orders.map((order) => order.id));
  if (farmerProductIds) itemQuery = itemQuery.in('product_id', farmerProductIds);
  const items = await result(itemQuery, 'Could not load order items.');
  res.json(orders.map((order) => {
    const orderItems = items.filter((item) => String(item.order_id) === String(order.id));
    const itemStatuses = orderItems.map((item) => item.status);
    const farmerStatus = farmerProductIds
      ? itemStatuses.every((status) => status === 'delivered') ? 'delivered'
        : itemStatuses.every((status) => status === 'rejected') ? 'rejected'
          : ['accepted', 'packed', 'shipped'].find((status) => itemStatuses.includes(status)) || 'pending'
      : order.status;
    return {
      ...order,
      item_count: orderItems.reduce((sum, item) => sum + item.quantity, 0),
      total: farmerProductIds
        ? orderItems.reduce((sum, item) => sum + Number(item.unit_price) * item.quantity, 0)
        : order.total,
      status: farmerStatus,
      items: orderItems.map(({ products, ...item }) => ({ ...item, product: products })),
    };
  }));
}));

app.post('/api/orders', requireAuth, requireRole('customer'), route(async (req, res) => {
  const { customer_name, delivery_address, delivery_option, payment_method, items } = req.body;
  if (!customer_name?.trim() || !req.profile.phone || !delivery_address?.trim()) {
    throw new ApiError(400, 'Your name, contact phone number, and delivery address are required.');
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) throw new ApiError(400, 'Your basket must contain between 1 and 50 items.');
  for (const item of items) {
    if (!Number.isSafeInteger(Number(item.product_id)) || Number(item.product_id) < 1 ||
        !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      throw new ApiError(400, 'Your basket contains an invalid product or quantity.');
    }
  }
  const { data, error } = await database().rpc('create_farm_order', {
    p_user_id: req.user.id,
    p_customer_name: customer_name.trim().slice(0, 120),
    p_phone: req.profile.phone,
    p_delivery_address: delivery_address.trim().slice(0, 1000),
    p_delivery_option: delivery_option || 'farmer_delivery',
    p_payment_method: payment_method,
    p_items: items.map((item) => ({ product_id: Number(item.product_id), quantity: Number(item.quantity) })),
  });
  if (error) throw messageFromRpc(error, 'Could not place your order.');
  res.status(201).json(data[0]);
}));

app.patch('/api/orders/:id', requireAuth, requireRole('farmer'), route(async (req, res) => {
  const farmer = await farmerFor(req.user.id);
  const { data, error } = await database().rpc('update_farmer_order_status', {
    p_order_id: validId(req.params.id),
    p_farmer_id: farmer.id,
    p_status: req.body.status,
  });
  if (error) throw messageFromRpc(error, 'Could not update the order status.');
  res.json({ id: Number(req.params.id), status: data });
}));

app.get('/api/subscription', requireAuth, requireRole('customer'), route(async (req, res) => {
  const subscription = await result(
    database().from('subscriptions').select('*').eq('user_id', req.user.id).maybeSingle(),
    'Could not load your vegetable-box subscription.',
  );
  res.json(subscription);
}));

app.put('/api/subscription', requireAuth, requireRole('customer'), route(async (req, res) => {
  const { delivery_address, box_size, delivery_day } = req.body;
  if (!delivery_address?.trim() || !['small', 'medium', 'large'].includes(box_size) ||
      typeof delivery_day !== 'string' || delivery_day.trim().length > 20) {
    throw new ApiError(400, 'Provide a delivery address, box size, and delivery day.');
  }
  const subscription = await result(
    database().from('subscriptions').upsert({
      user_id: req.user.id,
      delivery_address: delivery_address.trim().slice(0, 1000),
      box_size,
      delivery_day: delivery_day.trim(),
      active: true,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' }).select().single(),
    'Could not save your vegetable-box subscription.',
  );
  res.json(subscription);
}));

app.delete('/api/subscription', requireAuth, requireRole('customer'), route(async (req, res) => {
  await result(
    database().from('subscriptions').update({ active: false, updated_at: new Date().toISOString() }).eq('user_id', req.user.id),
    'Could not pause your vegetable-box subscription.',
  );
  res.status(204).end();
}));

app.get('/api/admin', requireAuth, requireRole('admin'), route(async (_req, res) => {
  const client = database();
  const [farmers, products, categories] = await Promise.all([
    result(client.from('farmers').select('*').order('created_at', { ascending: false }), 'Could not load farmer accounts.'),
    result(client.from('products').select('id,name,category,price,farmer_id,moderation_status,active,farmers(farm_name)').order('created_at', { ascending: false }), 'Could not load product listings.'),
    result(client.from('categories').select('*').order('name'), 'Could not load categories.'),
  ]);
  res.json({ farmers, products, categories });
}));

app.patch('/api/admin/farmers/:id', requireAuth, requireRole('admin'), route(async (req, res) => {
  const status = req.body.status;
  if (!['verified', 'rejected', 'pending'].includes(status)) throw new ApiError(400, 'Choose a valid farmer verification status.');
  const farmer = await result(
    database().from('farmers')
      .update({ verified: status === 'verified', verification_status: status, updated_at: new Date().toISOString() })
      .eq('id', validId(req.params.id)).select().maybeSingle(),
    'Could not update farmer verification.',
  );
  if (!farmer) throw new ApiError(404, 'Farmer account not found.');
  res.json(farmer);
}));

app.patch('/api/admin/products/:id', requireAuth, requireRole('admin'), route(async (req, res) => {
  const status = req.body.moderation_status;
  if (!['approved', 'rejected', 'pending'].includes(status)) throw new ApiError(400, 'Choose a valid listing moderation status.');
  const product = await result(
    database().from('products')
      .update({ moderation_status: status, active: status !== 'rejected', updated_at: new Date().toISOString() })
      .eq('id', validId(req.params.id)).select().maybeSingle(),
    'Could not update listing moderation.',
  );
  if (!product) throw new ApiError(404, 'Product listing not found.');
  res.json(product);
}));

app.post('/api/admin/categories', requireAuth, requireRole('admin'), route(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 50) : '';
  const slug = typeof req.body.slug === 'string'
    ? req.body.slug.toLowerCase().trim()
    : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new ApiError(400, 'Enter a category name and a valid category slug.');
  }
  const category = await result(
    database().from('categories').insert({ name, slug }).select().single(),
    'Could not create category.',
  );
  res.status(201).json(category);
}));

app.patch('/api/admin/categories/:slug', requireAuth, requireRole('admin'), route(async (req, res) => {
  if (typeof req.body.active !== 'boolean') throw new ApiError(400, 'Choose whether this category is active.');
  const category = await result(
    database().from('categories').update({ active: req.body.active })
      .eq('slug', String(req.params.slug).toLowerCase()).select().maybeSingle(),
    'Could not update the category.',
  );
  if (!category) throw new ApiError(404, 'Category not found.');
  res.json(category);
}));

app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  const status = error instanceof ApiError ? error.status : 500;
  if (!(error instanceof ApiError)) console.error('Unhandled API error:', error);
  res.status(status).json({
    error: error instanceof ApiError ? error.message : 'Something went wrong while contacting the database.',
  });
});

app.listen(port, () => console.log(`Farm Your Food API listening on http://localhost:${port}`));
