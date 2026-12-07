import { listPaginated, requireClient, unwrap } from './baseService';

export const inventoryService = {
  async listWarehouses() {
    const client = requireClient();
    return unwrap(await client.from('warehouses').select('*').order('is_default', { ascending: false }).order('name'));
  },
  async createWarehouse(payload) {
    const client = requireClient();
    return unwrap(await client.from('warehouses').insert(payload).select().single());
  },
  async listInventory({ page = 1, pageSize = 20, warehouseId = '', stockFilter = '' } = {}) {
    return listPaginated('inventory', {
      select: '*, warehouses(id, name, code), product_variants(id, sku, title, mrp, selling_price, products(id, name, status))',
      page,
      pageSize,
      orderBy: 'updated_at',
      ascending: false,
      applyFilters: (q) => {
        let query = q;
        if (warehouseId) query = query.eq('warehouse_id', warehouseId);
        if (stockFilter === 'out') query = query.eq('available_qty', 0);
        return query;
      },
    });
  },
  async transferStock({ sourceWarehouseId, destinationWarehouseId, variantId, quantity, reason }) {
    const client = requireClient();
    return unwrap(
      await client.rpc('transfer_inventory_stock', {
        p_source_warehouse_id: sourceWarehouseId,
        p_destination_warehouse_id: destinationWarehouseId,
        p_variant_id: variantId,
        p_quantity: Number(quantity),
        p_reason: reason || 'Inter-warehouse transfer',
      })
    );
  },
  async listAllVariantsForPicker() {
    const client = requireClient();
    return unwrap(
      await client
        .from('product_variants')
        .select('id, sku, title, products(id, name)')
        .eq('is_active', true)
        .order('sku')
        .limit(250)
    );
  },
  async adjustStock({ warehouseId, variantId, movementType, quantityDelta, reason, referenceType = 'manual' }) {
    const client = requireClient();
    return unwrap(
      await client.rpc('adjust_inventory_stock', {
        p_warehouse_id: warehouseId,
        p_variant_id: variantId,
        p_movement_type: movementType,
        p_quantity_delta: Number(quantityDelta),
        p_reason: reason,
        p_reference_type: referenceType,
        p_reference_id: null,
      })
    );
  },
  async listMovements({ page = 1, pageSize = 20, variantId = '' } = {}) {
    return listPaginated('stock_movements', {
      select: '*, warehouses(name, code), product_variants(sku, title, products(name)), profiles:created_by(full_name, email)',
      page,
      pageSize,
      orderBy: 'created_at',
      ascending: false,
      applyFilters: (q) => (variantId ? q.eq('variant_id', variantId) : q),
    });
  },
};
