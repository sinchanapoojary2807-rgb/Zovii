import { requireClient, unwrap } from './baseService';

export const dashboardService = {
  async getMetrics({ startDate, endDate } = {}) {
    const client = requireClient();

    let ordersQuery = client
      .from('orders')
      .select('id, order_number, order_status, payment_status, fulfilment_status, grand_total, discount_total, tax_total, placed_at, customer_name_snapshot')
      .order('placed_at', { ascending: false });

    let itemsQuery = client
      .from('order_items')
      .select('product_id, product_name_snapshot, quantity, line_total, orders!inner(placed_at, order_status), products(category_id, categories!products_category_id_fkey(name))')
      .limit(1000);

    if (startDate) {
      ordersQuery = ordersQuery.gte('placed_at', `${startDate}T00:00:00`);
      itemsQuery = itemsQuery.gte('orders.placed_at', `${startDate}T00:00:00`);
    }
    if (endDate) {
      ordersQuery = ordersQuery.lte('placed_at', `${endDate}T23:59:59`);
      itemsQuery = itemsQuery.lte('orders.placed_at', `${endDate}T23:59:59`);
    }

    const [ordersRes, orderItemsRes, productsRes, customersCountRes, recentCustomersRes, inventoryRes] = await Promise.all([
      ordersQuery,
      itemsQuery,
      client.from('products').select('id, status'),
      client.from('customer_profiles').select('id', { count: 'exact', head: true }),
      client.from('customer_profiles').select('id, customer_code, full_name, email, status, registered_at').order('registered_at', { ascending: false }).limit(6),
      client
        .from('inventory')
        .select('id, available_qty, low_stock_threshold, on_hand_qty, product_variants(sku, title, products(name)), warehouses(name)'),
    ]);

    const orders = unwrap(ordersRes);
    const orderItems = orderItemsRes.error ? [] : (orderItemsRes.data || []);
    const products = unwrap(productsRes);
    const customerCount = customersCountRes.error ? 0 : (customersCountRes.count || 0);
    const recentCustomers = recentCustomersRes.error ? [] : (recentCustomersRes.data || []);
    const inventoryRows = unwrap(inventoryRes);

    // Clear, documented metric definitions (no fabricated stats)
    const totalOrders = orders.length;
    const grossOrderValue = orders.reduce((sum, o) => sum + Number(o.grand_total || 0), 0);
    const paidOrders = orders.filter((o) => o.payment_status === 'paid');
    const collectedPayments = paidOrders.reduce((sum, o) => sum + Number(o.grand_total || 0), 0);
    const refundedOrders = orders.filter((o) => ['refunded', 'partially_refunded'].includes(o.payment_status));
    const returnedOrders = orders.filter((o) => o.order_status === 'returned');
    const cancelledOrders = orders.filter((o) => o.order_status === 'cancelled');
    const pendingOrders = orders.filter((o) => ['pending', 'confirmed', 'processing', 'packed'].includes(o.order_status));
    const completedOrders = orders.filter((o) => o.order_status === 'delivered');

    // Net sales excludes cancelled & returned orders
    const netSales = orders
      .filter((o) => !['cancelled', 'returned'].includes(o.order_status))
      .reduce((sum, o) => sum + Number(o.grand_total || 0), 0);

    // Order Status breakdown map
    const statusBreakdown = {};
    for (const o of orders) {
      statusBreakdown[o.order_status] = (statusBreakdown[o.order_status] || 0) + 1;
    }

    // Daily Revenue & Order Trend from non-cancelled/returned orders
    const trendMap = new Map();
    for (const o of orders) {
      const day = String(o.placed_at || '').slice(0, 10);
      if (!day) continue;
      const entry = trendMap.get(day) || { date: day, orders: 0, netRevenue: 0, grossValue: 0 };
      entry.orders += 1;
      entry.grossValue += Number(o.grand_total || 0);
      if (!['cancelled', 'returned'].includes(o.order_status)) {
        entry.netRevenue += Number(o.grand_total || 0);
      }
      trendMap.set(day, entry);
    }
    const revenueTrend = Array.from(trendMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const activeProducts = products.filter((p) => p.status === 'active').length;
    const lowStockAlerts = inventoryRows.filter((i) => i.available_qty > 0 && i.available_qty <= i.low_stock_threshold);
    const outOfStockItems = inventoryRows.filter((i) => i.available_qty === 0);

    // Top-selling products & categories excluding cancelled/returned orders
    const productAgg = new Map();
    const categoryAgg = new Map();

    for (const item of orderItems) {
      if (['cancelled', 'returned'].includes(item.orders?.order_status)) continue;
      const pName = item.product_name_snapshot || 'Unknown Product';
      const pKey = item.product_id || pName;
      const existingP = productAgg.get(pKey) || { name: pName, units: 0, revenue: 0 };
      existingP.units += Number(item.quantity || 0);
      existingP.revenue += Number(item.line_total || 0);
      productAgg.set(pKey, existingP);

      const catName = item.products?.categories?.name || 'Uncategorized';
      const existingC = categoryAgg.get(catName) || { name: catName, units: 0, revenue: 0 };
      existingC.units += Number(item.quantity || 0);
      existingC.revenue += Number(item.line_total || 0);
      categoryAgg.set(catName, existingC);
    }

    const topProducts = Array.from(productAgg.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
    const topCategories = Array.from(categoryAgg.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return {
      totalOrders,
      grossOrderValue,
      collectedPayments,
      netSales,
      pendingCount: pendingOrders.length,
      completedCount: completedOrders.length,
      cancelledCount: cancelledOrders.length,
      returnsCount: returnedOrders.length,
      refundsCount: refundedOrders.length,
      customerCount,
      productCount: products.length,
      activeProductCount: activeProducts,
      lowStockCount: lowStockAlerts.length,
      outOfStockCount: outOfStockItems.length,
      statusBreakdown,
      revenueTrend,
      recentOrders: orders.slice(0, 6),
      recentCustomers,
      stockAlerts: [...outOfStockItems, ...lowStockAlerts].slice(0, 8),
      topProducts,
      topCategories,
    };
  },
};
